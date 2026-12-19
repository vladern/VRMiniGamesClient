import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { PocketAceState, Vec3 } from '../../domain/pocket-ace.types';
import { GUN_SPEED, JOLT_S, LEAN_PER_SPEED, MAX_LEAN_RAD, MUZZLE_FLASH_S, OVERDRIVE_SPIN, ROTOR_SPEED } from './animation.constants';
import { clamp, follow, settle } from './easing';
import type { FlameSwarm } from './flame-swarm';
import { buildRig, posePart } from './model-rig';
import type { ModelRig } from './model-rig.types';
import { PALETTE } from './pocket-ace-palette.constants';

/** Moves the parts of the player's ship. It leans around its core, so the part that can be hit stays in the hand. */
export class ShipAnimator {
  private rig: ModelRig;
  private readonly speed: ThreeObject;
  private last: Vec3 | null = null;
  private spinRad = 0;
  private spinRate = 1;
  private joltS = 0;

  constructor(
    T: Three,
    private readonly ship: ThreeObject
  ) {
    this.rig = buildRig(ship);
    this.speed = new T.Vector3();
  }

  /** Call it again when the model replaces the simple ship. */
  refresh(): void {
    this.rig = buildRig(this.ship);
  }

  jolt(): void {
    this.joltS = JOLT_S;
  }

  /** Expects the ship already placed and looking forward. */
  update({ ship, overdriveS }: PocketAceState, nowS: number, dt: number): void {
    this.measureSpeed(ship.pos, dt);
    const { x: left, z: ahead } = this.speed;
    this.joltS = Math.max(0, this.joltS - dt);
    const shake = this.joltS > 0 ? Math.sin(nowS * 45) * 0.5 * (1 - settle(this.joltS / JOLT_S)) : 0;
    // In the hand the wrist rolls the ship; leaning by itself as well would fight it.
    const lean = ship.up ? 0 : clamp(-left * LEAN_PER_SPEED, -MAX_LEAN_RAD, MAX_LEAN_RAD);
    this.ship.rotateZ(lean + shake);

    this.spinRate += ((overdriveS > 0 ? OVERDRIVE_SPIN : 1) - this.spinRate) * follow(8, dt);
    this.spinRad += this.spinRate * dt;
    const tilt = clamp(ahead * LEAN_PER_SPEED, -MAX_LEAN_RAD, MAX_LEAN_RAD);
    for (const nacelle of this.rig.nacelle) posePart(nacelle, tilt);
    for (const rotor of this.rig.rotor) posePart(rotor, this.spinRad * ROTOR_SPEED * rotor.side);
    for (const gun of this.rig.gun) posePart(gun, this.spinRad * GUN_SPEED * gun.side);
  }

  addFlames(flames: FlameSwarm, { shots, overdriveS }: PocketAceState): void {
    if (!this.ship.visible) return;
    const push = clamp(this.speed.z * 2, -1, 3) + (overdriveS > 0 ? 3 : 0);
    for (const { node } of this.rig.flame) {
      const isLift = node.name.includes('lift');
      flames.add(node, isLift ? 0.9 : 7 + push * 2, PALETTE.shipGlow);
    }
    const newest = shots.at(-1);
    if (!newest || newest.ageS > MUZZLE_FLASH_S) return;
    for (const { node } of this.rig.muzzle) flames.add(node, 2.2, PALETTE.beam);
  }

  /** Where the tip of each gun is now. The simple ship has no guns and fires from its core. */
  gunTips(): Vec3[] {
    const tips = this.rig.muzzle.map(({ node }) => {
      const { x, y, z } = node.getWorldPosition(this.speed.clone());
      return { x, y, z };
    });
    return tips.length > 0 ? tips : [{ ...this.ship.position }];
  }

  /** Smoothed speed of the hand, seen from the ship: x to its left, z ahead. */
  private measureSpeed(pos: Vec3, dt: number): void {
    const last = this.last ?? pos;
    const now = this.speed.clone().set(pos.x - last.x, pos.y - last.y, pos.z - last.z).divideScalar(Math.max(dt, 1e-4));
    now.applyQuaternion(this.ship.quaternion.clone().invert());
    this.speed.lerp(now, follow(9, dt));
    this.last = { ...pos };
  }
}
