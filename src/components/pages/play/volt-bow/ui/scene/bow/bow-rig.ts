import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { FULL_DRAW_M, STRING_REST_M } from '../../../domain/engine/bow-draw.constants';
import type { BowHold } from '../../input/bow-hold.types';
import { REST_OVER_GRIP_M } from '../../input/hand-axes.constants';
import { MODELS } from '../models.constants';
import { CORD, CYAN, PLASMA } from '../palette.constants';

/** Most that a limb can turn, and halvings to find how much it does. */
const MAX_BEND = 0.8;
const BEND_STEPS = 12;
const STRING_R = 0.0022;
/** The string shakes for this long after a shot. */
const SHAKE_S = 0.35;

/** The bow: limbs that bend, and a cord that follows the hand and lights up as it is drawn. */
export class BowRig {
  readonly group: ThreeObject;
  private readonly strings: readonly ThreeObject[];
  private readonly light: ThreeObject;
  private readonly lit: ThreeObject;
  private readonly basis: { x: ThreeObject; y: ThreeObject; z: ThreeObject; turn: ThreeObject };
  /** `long` is the length of its half of the string, that never changes. */
  private limbs: { limb: ThreeObject; tip: ThreeObject; way: 1 | -1; long: number }[] = [];
  private readonly nock: ThreeObject;
  private readonly from: ThreeObject;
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
    const back = STRING_REST_M + hold.pull * FULL_DRAW_M + Math.sin(nowS * 160) * 0.012 * (this.shakeS / SHAKE_S);
    this.nock.set(0, REST_OVER_GRIP_M, back);
    this.lit.set(hold.isCharged ? PLASMA : CYAN).multiplyScalar(1 + hold.pull);
    this.light.color.set(CORD).lerp(this.lit, hold.isCharged ? 1 : hold.pull);
    this.limbs.forEach((side, i) => {
      this.bend(side);
      this.stretch(this.strings[i]);
    });
  }

  dispose(): void {
    this.strings[0].geometry.dispose();
    this.light.dispose();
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
    this.nock.set(0, REST_OVER_GRIP_M, STRING_REST_M);
    this.limbs = (['t', 'b'] as const).map((name, i) => {
      const side = { limb: model.getObjectByName(`limb_${name}`), tip: model.getObjectByName(`tip_${name}`), way: i ? (-1 as const) : (1 as const), long: 0 };
      this.turn(side, 0);
      return { ...side, long: this.from.distanceTo(this.nock) };
    });
  }

  /** Turns a limb until its tip is where the string, that doesn't stretch, can reach it. */
  private bend(side: (typeof this.limbs)[number]): void {
    let least = 0;
    let most = MAX_BEND;
    for (let i = 0; i < BEND_STEPS; i++) {
      const angle = (least + most) / 2;
      this.turn(side, angle);
      if (this.from.distanceTo(this.nock) > side.long) least = angle;
      else most = angle;
    }
  }

  /** Leaves in `from` where the tip goes. */
  private turn({ limb, tip, way }: Pick<(typeof this.limbs)[number], 'limb' | 'tip' | 'way'>, angle: number): void {
    limb.rotation.x = angle * way;
    limb.updateMatrix();
    this.from.copy(tip.position).applyMatrix4(limb.matrix);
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
