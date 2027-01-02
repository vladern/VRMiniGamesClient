import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { AblastEnemy } from '../../../domain/ablast.types';
import type { BodyPose, EnemyMood, Joint, PosePart } from './enemy-pose.types';

const NOZZLE = /^nozzle_/;
const RECOIL_S = 0.35;
/** How much the lights of the model grow when it is hit and while it charges. */
const HIT_GLOW = 3.2;
const CHARGE_GLOW = 0.9;
const OPEN_GLOW = 1.6;

/** One enemy body in motion: keeps its mood smooth and passes it to the pose of its kind. */
export class EnemyRig {
  private readonly joints = new Map<string, Joint>();
  private readonly flames: ThreeObject[] = [];
  private readonly mood: EnemyMood;
  private wasCharging = false;
  private lastS: number | null = null;

  constructor(
    readonly model: ThreeObject,
    private readonly body: BodyPose,
    flame: ThreeObject,
    seed: number
  ) {
    const nozzles: ThreeObject[] = [];
    model.traverse((node: ThreeObject) => {
      const { x, y, z } = node.rotation;
      if (node.name) this.joints.set(node.name, { node, x, y, z });
      if (NOZZLE.test(node.name)) nozzles.push(node);
    });
    for (const nozzle of nozzles) {
      const copy = flame.clone();
      // The nozzle of a leg points a little outwards and back, like the leg.
      copy.rotation.set(0.25, 0, nozzle.name.endsWith('_r') ? 0.3 : nozzle.name.endsWith('_l') ? -0.3 : 0);
      nozzle.add(copy);
      this.flames.push(copy);
    }
    this.mood = { timeS: 0, seed, charge: 0, recoil: 0, hurt: 0, vx: 0, vy: 0, rushS: 0, walkedM: 0, dive: 0, open: 0 };
  }

  update(enemy: AblastEnemy, nowS: number, isCalm: boolean): void {
    const dt = Math.min(0.1, nowS - (this.lastS ?? nowS));
    this.lastS = nowS;
    this.feel(enemy, dt);
    if (!isCalm) this.advance(nowS, dt);
    this.body(this.mood, this.pose);
    this.burn(nowS, isCalm);
    this.glow();
  }

  private feel(enemy: AblastEnemy, dt: number): void {
    const { mood } = this;
    const follow = (rate: number): number => 1 - Math.exp(-rate * dt);
    const isDiving = Boolean(enemy.dive);
    if (this.wasCharging && !enemy.isCharging) mood.recoil = 1;
    else mood.recoil = Math.max(0, mood.recoil - dt / RECOIL_S);
    this.wasCharging = enemy.isCharging;
    mood.charge += ((enemy.isCharging && !isDiving ? 1 : 0) - mood.charge) * follow(9);
    mood.dive += ((isDiving ? 1 : 0) - mood.dive) * follow(10);
    mood.open += (((enemy.openFor ?? 0) > 0 ? 1 : 0) - mood.open) * follow(8);
    mood.hurt = Math.max(enemy.hitFlash > 0 ? 1 : 0, mood.hurt - dt * 4);
    mood.vx += (Math.max(-3, Math.min(3, enemy.vx)) - mood.vx) * follow(5);
    mood.vy += (Math.max(-3, Math.min(3, enemy.vy)) - mood.vy) * follow(5);
  }

  private advance(nowS: number, dt: number): void {
    this.mood.timeS = nowS;
    this.mood.rushS += this.mood.charge * dt;
    this.mood.walkedM += Math.min(1.5, Math.abs(this.mood.vx)) * dt;
  }

  private burn(nowS: number, isCalm: boolean): void {
    const { charge, dive, vy, seed } = this.mood;
    const push = 0.8 + charge * 0.5 + dive * 1.6 + Math.max(0, vy) * 0.35;
    this.flames.forEach((flame, i) => {
      const flicker = isCalm ? 1 : 0.85 + 0.15 * Math.sin(nowS * 38 + seed + i * 2) + 0.1 * Math.sin(nowS * 71 + i);
      flame.scale.set(1, push * flicker, 1);
    });
  }

  private glow(): void {
    const { charge, hurt, open, timeS } = this.mood;
    const pulse = open * (0.6 + 0.4 * Math.sin(timeS * 9)) * OPEN_GLOW;
    for (const material of this.model.userData['materials']) {
      material.emissiveIntensity = 1 + charge * CHARGE_GLOW + hurt * HIT_GLOW + pulse;
      // The whole hull flashes, not only its lights.
      material.envMapIntensity = 1 + hurt * 5;
    }
  }

  private readonly pose: PosePart = (part, x, y, z, stretchY = 1) => {
    const joint = this.joints.get(part);
    if (!joint) return;
    joint.node.rotation.set(joint.x + x, joint.y + y, joint.z + z);
    joint.node.scale.y = stretchY;
  };

  /** Copies share geometry and textures; only the material is their own. */
  dispose(): void {
    for (const material of this.model.userData['materials']) material.dispose();
  }
}
