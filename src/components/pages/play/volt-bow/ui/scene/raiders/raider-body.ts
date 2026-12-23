import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { turned } from '../../../domain/engine/vec';
import { RAIDERS } from '../../../domain/volt-bow.constants';
import type { Raider, Vec3 } from '../../../domain/volt-bow.types';
import { kneeAt, kneeAxis } from './leg-bend';
import { LEGS } from './raider-legs.constants';
import type { Walk } from './raider-legs.types';
import { raiderPose } from './raider-pose';
import type { RaiderPart } from './raider-pose.types';
import { newWalk, stepWalk } from './raider-walk';

/** Puts together a robot that walks: its body over its feet, and the bones of each leg between them. */
export class RaiderBody {
  private readonly walks = new Map<number, Walk>();
  private readonly root: ThreeObject;
  private readonly limb: ThreeObject;
  private readonly matrix: ThreeObject;
  private readonly axes: readonly ThreeObject[];
  private readonly hip: ThreeObject;

  constructor(T: Three) {
    this.root = new T.Object3D();
    this.limb = new T.Object3D();
    this.root.add(this.limb);
    this.root.rotation.order = this.limb.rotation.order = 'YXZ';
    this.matrix = new T.Matrix4();
    this.axes = [0, 1, 2].map(() => new T.Vector3());
    this.hip = new T.Vector3();
  }

  /** Returns the places where its feet land now. */
  walk(raider: Raider, dt: number): Vec3[] {
    const walk = this.walks.get(raider.id);
    if (!walk) {
      this.walks.set(raider.id, newWalk(raider));
      return [];
    }
    walk.shoutS += dt;
    return stepWalk(walk, raider, dt);
  }

  shout(id: number): void {
    const walk = this.walks.get(id);
    if (walk) walk.shoutS = 0;
  }

  /** Drops the walks of the robots that are gone. */
  forget(here: ReadonlyMap<number, unknown>): void {
    for (const id of this.walks.keys()) if (!here.has(id)) this.walks.delete(id);
  }

  /** `joints` has the place of each part in the model. `act` gets a matrix that the next part overwrites. */
  eachPart(raider: Raider, joints: ReadonlyMap<RaiderPart, ThreeObject>, act: (part: RaiderPart, at: ThreeObject, flash: number) => void): void {
    const walk = this.walks.get(raider.id) ?? newWalk(raider);
    const { shift, lean, roll, turn, eyeTurn, eyeUp, ram, flash } = raiderPose(raider, walk);
    const { hipY } = LEGS[raider.kind];
    const { root, limb } = this;
    const aside = turned(shift, walk.yaw);
    root.position.set(raider.pos.x + aside.x, raider.pos.y + hipY + aside.y, raider.pos.z + aside.z);
    root.rotation.set(lean, walk.yaw + turn, roll);
    for (const [part, joint] of joints) {
      if (part === 'thigh' || part === 'shin' || part === 'foot') continue;
      if (part === 'tank' || part === 'coolant') {
        this.eachTank(raider, part === 'coolant', (at) => act(part, at, flash));
        continue;
      }
      limb.position.set(joint.x, joint.y - hipY, joint.z + (part === 'ram' ? ram : 0));
      limb.rotation.set(part === 'eye' ? eyeUp : 0, part === 'eye' ? eyeTurn : 0, 0);
      root.updateMatrixWorld(true);
      act(part, limb.matrixWorld, flash);
    }
    if (joints.size > 0) this.eachBone(raider, walk, (part, at) => act(part, at, flash));
  }

  /** The canisters that are still whole, around the body. */
  private eachTank({ kind, spent }: Raider, isCold: boolean, act: (at: ThreeObject) => void): void {
    const { tanks } = RAIDERS[kind];
    tanks?.places.forEach((place, i) => {
      if (place.isCold !== isCold || spent.includes(i)) return;
      this.limb.position.set(Math.sin(place.turn) * tanks.out, tanks.y - LEGS[kind].hipY, Math.cos(place.turn) * tanks.out);
      this.limb.rotation.set(0, place.turn, 0);
      this.root.updateMatrixWorld(true);
      act(this.limb.matrixWorld);
    });
  }

  private eachBone({ kind }: Raider, walk: Walk, act: (part: RaiderPart, at: ThreeObject) => void): void {
    const { legs, thigh, shin, ankle, toes: hang } = LEGS[kind];
    walk.feet.forEach(({ at, air }, i) => {
      const spec = legs[i];
      const hip = this.hip.set(spec.hip.x, 0, spec.hip.z).applyMatrix4(this.root.matrixWorld);
      const heel = { ...at, y: at.y + ankle };
      const bendTo = turned({ y: 0, ...spec.knee }, walk.yaw);
      const knee = kneeAt(hip, heel, thigh, shin, bendTo);
      const axis = kneeAxis(hip, heel, bendTo);
      act('thigh', this.bone(hip, knee, axis));
      act('shin', this.bone(knee, heel, axis));
      // They come up again before the foot lands.
      const toes = air === null ? 0 : Math.sin(2 * Math.PI * air) * hang;
      const outwards = Math.abs(spec.foot.z) > 0.1 ? Math.atan2(spec.foot.x, spec.foot.z) * 0.25 : 0;
      this.limbAt(heel, toes, walk.yaw + outwards);
      act('foot', this.matrix);
    });
  }

  private limbAt({ x, y, z }: ThreeObject, pitch: number, yaw: number): void {
    const { limb, matrix } = this;
    limb.rotation.set(pitch, yaw, 0);
    matrix.makeRotationFromEuler(limb.rotation).setPosition(x, y, z);
  }

  /** A bone hangs from its joint along -Y in the model, and bends around X. */
  private bone(from: ThreeObject, to: ThreeObject, axis: ThreeObject): ThreeObject {
    const [x, y, z] = this.axes;
    y.set(from.x - to.x, from.y - to.y, from.z - to.z).normalize();
    x.set(axis.x, axis.y, axis.z);
    z.crossVectors(x, y).normalize();
    x.crossVectors(y, z);
    return this.matrix.makeBasis(x, y, z).setPosition(from.x, from.y, from.z);
  }
}
