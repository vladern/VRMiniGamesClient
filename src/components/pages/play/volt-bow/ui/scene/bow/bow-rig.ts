import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { FULL_DRAW_M, STRING_REST_M } from '../../../domain/engine/bow-draw.constants';
import type { Vec3 } from '../../../domain/volt-bow.types';
import type { BowHold } from '../../input/bow-hold.types';
import { REST_OVER_GRIP_M } from '../../input/hand-axes.constants';
import { MODELS } from '../models.constants';
import { CABLE, CORD, CYAN, PLASMA } from '../palette.constants';
import { BowCharms } from './bow-charms';
import { SightGlass } from './sight-glass';
import type { BowSide } from './bow-rig.types';

/** Most that a limb can turn, and halvings to find how much it does. */
const MAX_BEND = 0.8;
const BEND_STEPS = 12;
const STRING_R = 0.0022;
const CABLE_R = 0.0013;
/** Turn of the limbs at full draw. The rest of the way comes from the string that the wheels let go. */
const FULL_BEND = 0.17;
/** It matches WHEEL_R in scripts/blender/bow_parts.py. */
const WHEEL_R = 0.052;
/** The string shakes for this long after a shot. */
const SHAKE_S = 0.35;

/** A compound bow: limbs that bend, wheels that let the string go, two crossed cables, and a string that lights up as it is drawn. */
export class BowRig {
  readonly group: ThreeObject;
  private readonly strings: readonly ThreeObject[];
  private readonly cables: readonly ThreeObject[];
  private readonly charms: BowCharms;
  private readonly glass: SightGlass;
  private readonly light: ThreeObject;
  private readonly lit: ThreeObject;
  private readonly basis: { x: ThreeObject; y: ThreeObject; z: ThreeObject; turn: ThreeObject };
  private sides: BowSide[] = [];
  private readonly nock: ThreeObject;
  private readonly from: ThreeObject;
  private readonly to: ThreeObject;
  private readonly along: ThreeObject;
  private shakeS = 0;

  constructor(
    T: Three,
    private readonly library: ModelLibrary
  ) {
    this.group = new T.Group();
    this.light = new T.MeshBasicMaterial({ color: CORD, toneMapped: false });
    this.lit = new T.Color();
    const thread = new T.CylinderGeometry(STRING_R, STRING_R, 1, 6);
    this.strings = [0, 1].map(() => new T.Mesh(thread, this.light));
    const cable = new T.CylinderGeometry(CABLE_R, CABLE_R, 1, 5);
    this.cables = [0, 1].map(() => new T.Mesh(cable, new T.MeshBasicMaterial({ color: CABLE })));
    this.group.add(...this.strings, ...this.cables);
    this.charms = new BowCharms(T);
    this.glass = new SightGlass(T);
    this.group.add(this.glass.mesh);
    const axis = (): ThreeObject => new T.Vector3();
    this.basis = { x: axis(), y: axis(), z: axis(), turn: new T.Matrix4() };
    this.nock = axis();
    this.from = axis();
    this.to = axis();
    this.along = axis();
  }

  shoot(): void {
    this.shakeS = SHAKE_S;
  }

  /** `aim` is where the arrow would land, for whoever looks through the ring. */
  draw(hold: BowHold | null, dt: number, nowS: number, aim: Vec3 | null = null): void {
    this.group.visible = Boolean(hold);
    if (this.sides.length === 0) this.load();
    if (!hold) return this.charms.rest();
    this.aim(hold);
    this.shakeS = Math.max(0, this.shakeS - dt);
    const back = STRING_REST_M + hold.pull * FULL_DRAW_M + Math.sin(nowS * 160) * 0.012 * (this.shakeS / SHAKE_S);
    this.nock.set(0, REST_OVER_GRIP_M, back);
    this.lit.set(hold.isCharged ? PLASMA : CYAN).multiplyScalar(1 + hold.pull);
    this.light.color.set(CORD).lerp(this.lit, hold.isCharged ? 1 : hold.pull);
    this.sides.forEach((side, i) => {
      const loose = side.slack * hold.pull;
      this.bend(side, side.long + loose);
      side.wheel.rotation.x = (loose / WHEEL_R) * side.way;
      this.stretch(this.strings[i], this.from, this.nock);
    });
    this.cross();
    this.group.updateWorldMatrix(true, true);
    this.charms.draw(dt);
    this.glass.draw(aim, hold.pull);
  }

  dispose(): void {
    this.glass.dispose();
    this.strings[0].geometry.dispose();
    this.light.dispose();
    this.cables[0].geometry.dispose();
    for (const { material } of this.cables) material.dispose();
  }

  /** The model shoots to -Z with the grip at the origin. */
  private aim({ rest, forward, up, isMirrored }: BowHold): void {
    const { x, y, z, turn } = this.basis;
    z.set(-forward.x, -forward.y, -forward.z).normalize();
    x.set(up.x, up.y, up.z).cross(z).normalize();
    y.copy(z).cross(x);
    this.group.quaternion.setFromRotationMatrix(turn.makeBasis(x, y, z));
    this.group.position.set(rest.x, rest.y, rest.z).addScaledVector(y, -REST_OVER_GRIP_M);
    this.group.scale.x = isMirrored ? -1 : 1;
  }

  private load(): void {
    const model = this.library.copy(MODELS.bow);
    if (!model) return;
    this.group.add(model);
    this.charms.load(model);
    this.sides = (['t', 'b'] as const).map((name, i): BowSide => {
      const [limb, wheel, tip, wind, end] = ['limb', 'wheel', 'tip', 'wind', 'end'].map((part) => model.getObjectByName(`${part}_${name}`));
      const side = { limb, wheel, tip, wind, end, way: i ? (-1 as const) : (1 as const) };
      const long = this.reach(side, 0, STRING_REST_M);
      return { ...side, long, slack: this.reach(side, FULL_BEND, STRING_REST_M + FULL_DRAW_M) - long };
    });
  }

  /** From the string of a bent limb to a nock this far back. */
  private reach(side: Pick<BowSide, 'limb' | 'tip' | 'way'>, angle: number, back: number): number {
    this.turn(side, angle);
    return this.from.distanceTo(this.nock.set(0, REST_OVER_GRIP_M, back));
  }

  /** Turns a limb until its end is where this length of string can reach it. */
  private bend(side: BowSide, long: number): void {
    let least = 0;
    let most = MAX_BEND;
    for (let i = 0; i < BEND_STEPS; i++) {
      const angle = (least + most) / 2;
      this.turn(side, angle);
      if (this.from.distanceTo(this.nock) > long) least = angle;
      else most = angle;
    }
  }

  /** Leaves in `from` where the string goes. */
  private turn({ limb, tip, way }: Pick<BowSide, 'limb' | 'tip' | 'way'>, angle: number): void {
    limb.rotation.x = angle * way;
    limb.updateMatrix();
    this.from.copy(tip.position).applyMatrix4(limb.matrix);
  }

  /** Each cable goes from the wheel of one limb to the axle of the other. */
  private cross(): void {
    this.sides.forEach(({ limb, wind }, i) => {
      const other = this.sides[1 - i];
      this.from.copy(wind.position).applyMatrix4(limb.matrix);
      this.to.copy(other.end.position).applyMatrix4(other.limb.matrix);
      this.stretch(this.cables[i], this.from, this.to);
    });
  }

  private stretch(thread: ThreeObject, from: ThreeObject, to: ThreeObject): void {
    this.along.copy(to).sub(from);
    const length = this.along.length();
    thread.position.copy(from).add(to).multiplyScalar(0.5);
    thread.quaternion.setFromUnitVectors(thread.up, this.along.divideScalar(length));
    thread.scale.set(1, length, 1);
  }
}
