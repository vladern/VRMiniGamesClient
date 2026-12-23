import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { GATE_MARK, chargeOf, muzzleAt } from '../../../domain/engine/cannon';
import type { Raider, Vec3 } from '../../../domain/volt-bow.types';

const GLOW = '#ff7a24';
const HOT = '#ffe2b0';
const MAX = 6;
/** Ball of fire at the muzzle: its size when it starts to charge, and how much it grows. */
const BALL = { small: 0.03, grows: 0.15 };
const BEAM = { lastsS: 0.28, r: 0.09 };

/** The cannons of the big machines: a light that grows at the muzzle, to give time to spoil the shot, and the beam to the gate. */
export class CannonFire {
  readonly group: ThreeObject;
  private readonly balls: InstancePool;
  private readonly beams: InstancePool;
  private shots: { from: Vec3; ageS: number }[] = [];
  private nowS = 0;

  constructor(T: Three) {
    const light = (): ThreeObject => new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    this.balls = new InstancePool(T, new T.IcosahedronGeometry(1, 2), light(), MAX * 2);
    this.beams = new InstancePool(T, new T.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2), light(), MAX * 2);
    this.group = new T.Group();
    this.group.add(this.balls.mesh, this.beams.mesh);
  }

  shoot(from: Vec3): void {
    this.shots.push({ from: { ...from }, ageS: 0 });
  }

  draw(raiders: readonly Raider[], dt: number): void {
    this.nowS += dt;
    this.balls.begin();
    for (const raider of raiders) {
      const charge = chargeOf(raider);
      if (charge === null || raider.frozenS > 0) continue;
      const size = (BALL.small + BALL.grows * charge ** 1.6) * (0.92 + 0.08 * Math.sin(this.nowS * 38));
      this.ball(muzzleAt(raider), size, GLOW, 0.8);
      this.ball(muzzleAt(raider), size * 0.55, HOT, 0.9);
    }
    this.balls.end();
    for (const shot of this.shots) shot.ageS += dt;
    this.shots = this.shots.filter(({ ageS }) => ageS < BEAM.lastsS);
    this.beams.begin();
    for (const { from, ageS } of this.shots) {
      const left = 1 - ageS / BEAM.lastsS;
      this.beam(from, BEAM.r * left, GLOW, left);
      this.beam(from, BEAM.r * 0.4 * left, HOT, left);
    }
    this.beams.end();
  }

  dispose(): void {
    this.balls.dispose();
    this.beams.dispose();
  }

  private ball({ x, y, z }: Vec3, size: number, color: string, power: number): void {
    const { next } = this.balls;
    next.position.set(x, y, z);
    next.scale.setScalar(size);
    this.balls.push(color, power);
  }

  private beam(from: Vec3, r: number, color: string, power: number): void {
    const { next } = this.beams;
    next.position.set((from.x + GATE_MARK.x) / 2, (from.y + GATE_MARK.y) / 2, (from.z + GATE_MARK.z) / 2);
    next.lookAt(GATE_MARK.x, GATE_MARK.y, GATE_MARK.z);
    next.scale.set(r, r, Math.hypot(GATE_MARK.x - from.x, GATE_MARK.y - from.y, GATE_MARK.z - from.z));
    this.beams.push(color, power);
  }
}
