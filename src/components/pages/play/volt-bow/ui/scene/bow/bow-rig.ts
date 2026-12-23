import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { FULL_DRAW_M, STRING_REST_M } from '../../../domain/engine/bow-draw';
import type { BowHold } from '../../input/bow-hold.types';
import { REST_OVER_GRIP_M } from '../../input/hand-axes.constants';
import { MODELS } from '../models.constants';
import { CYAN, PLASMA } from '../palette.constants';

/** Turn of each limb with the string fully drawn. */
const BEND = 0.42;
const STRING_R = 0.0022;
/** The string shakes for this long after a shot. */
const SHAKE_S = 0.35;

/** The bow: limbs that bend, and a string of light that follows the hand. */
export class BowRig {
  readonly group: ThreeObject;
  private readonly strings: readonly ThreeObject[];
  private readonly light: ThreeObject;
  private readonly basis: { x: ThreeObject; y: ThreeObject; z: ThreeObject; turn: ThreeObject };
  private limbs: { limb: ThreeObject; tip: ThreeObject; bend: number }[] = [];
  private readonly nock: ThreeObject;
  private readonly from: ThreeObject;
  private readonly along: ThreeObject;
  private shakeS = 0;
  private lastPull = 0;

  constructor(
    T: Three,
    private readonly library: ModelLibrary
  ) {
    this.group = new T.Group();
    this.light = new T.MeshBasicMaterial({ color: CYAN, toneMapped: false });
    const thread = new T.CylinderGeometry(STRING_R, STRING_R, 1, 6);
    this.strings = [0, 1].map(() => new T.Mesh(thread, this.light));
    this.group.add(...this.strings);
    const axis = (): ThreeObject => new T.Vector3();
    this.basis = { x: axis(), y: axis(), z: axis(), turn: new T.Matrix4() };
    this.nock = axis();
    this.from = axis();
    this.along = axis();
  }

  shoot(): void {
    this.shakeS = SHAKE_S;
  }

  draw(hold: BowHold | null, dt: number, nowS: number): void {
    this.group.visible = Boolean(hold);
    if (this.limbs.length === 0) this.load();
    if (!hold) return;
    this.aim(hold);
    this.shakeS = Math.max(0, this.shakeS - dt);
    this.lastPull = hold.pull;
    const back = STRING_REST_M + hold.pull * FULL_DRAW_M + Math.sin(nowS * 160) * 0.012 * (this.shakeS / SHAKE_S);
    this.nock.set(0, REST_OVER_GRIP_M, back);
    this.light.color.set(hold.isCharged ? PLASMA : CYAN).multiplyScalar(1 + hold.pull);
    this.limbs.forEach(({ limb, tip, bend }, i) => {
      limb.rotation.x = bend * this.lastPull;
      limb.updateMatrix();
      this.from.copy(tip.position).applyMatrix4(limb.matrix);
      this.stretch(this.strings[i]);
    });
  }

  dispose(): void {
    this.strings[0].geometry.dispose();
    this.light.dispose();
  }

  /** The model shoots to -Z with the grip at the origin. */
  private aim({ rest, forward, up }: BowHold): void {
    const { x, y, z, turn } = this.basis;
    z.set(-forward.x, -forward.y, -forward.z).normalize();
    x.set(up.x, up.y, up.z).cross(z).normalize();
    y.copy(z).cross(x);
    this.group.quaternion.setFromRotationMatrix(turn.makeBasis(x, y, z));
    this.group.position.set(rest.x, rest.y, rest.z).addScaledVector(y, -REST_OVER_GRIP_M);
  }

  private load(): void {
    const model = this.library.copy(MODELS.bow);
    if (!model) return;
    this.group.add(model);
    const limb = (side: 't' | 'b', bend: number) => ({ limb: model.getObjectByName(`limb_${side}`), tip: model.getObjectByName(`tip_${side}`), bend });
    this.limbs = [limb('t', BEND), limb('b', -BEND)];
  }

  /** From the tip of a limb to the nock. */
  private stretch(string: ThreeObject): void {
    this.along.copy(this.nock).sub(this.from);
    const length = this.along.length();
    string.position.copy(this.from).add(this.nock).multiplyScalar(0.5);
    string.quaternion.setFromUnitVectors(string.up, this.along.divideScalar(length));
    string.scale.set(1, length, 1);
  }
}
