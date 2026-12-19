import type { PocketAceEnemy, Vec3 } from '../pocket-ace.types';
import { add, distance, lerp, normalize, scale, sub } from './vec';

const SPARK_SPEED = 0.68;
/** How fast a spark turns towards the ship, per second. Lower is easier to dodge. */
const SPARK_TURN = 1.6;
/** Closer than this a spark stops steering and flies straight, so one sharp dodge beats it. */
const SPARK_COMMIT_R = 0.5;
/** Seconds an enemy takes to fly in. */
export const ENTRY_S = 1.8;

/** The spark steers towards the ship, but can only turn so fast, and commits to its line when close. */
export function homeIn(enemy: PocketAceEnemy, ship: Vec3, dt: number): void {
  if (distance(enemy.pos, ship) < SPARK_COMMIT_R && enemy.ageS > 0.5) enemy.committed = true;
  if (!enemy.committed) {
    const wanted = scale(normalize(sub(ship, enemy.pos)), SPARK_SPEED);
    enemy.vel = lerp(enemy.vel, wanted, Math.min(1, SPARK_TURN * dt));
  }
  enemy.pos = add(enemy.pos, scale(enemy.vel, dt));
}

/** Flies in on a curve to its anchor, then bobs gently around it. It keeps still while its lasers sweep. */
export function hover(enemy: PocketAceEnemy, dt: number): void {
  const { ageS, from, bend, anchor } = enemy;
  if (ageS < ENTRY_S) {
    const t = ageS / ENTRY_S;
    const eased = t * t * (3 - 2 * t);
    moveTo(enemy, lerp(lerp(from, bend, eased), lerp(bend, anchor, eased), eased), dt);
    return;
  }
  const bob = enemy.laser ? enemy.pos.y : anchor.y + Math.sin((ageS - ENTRY_S) * 1.7) * 0.12;
  moveTo(enemy, lerp(enemy.pos, { ...anchor, y: bob }, Math.min(1, 5 * dt)), dt);
}

/** Moves an enemy to a point and keeps its speed right. */
export function moveTo(enemy: PocketAceEnemy, next: Vec3, dt: number): void {
  enemy.vel = scale(sub(next, enemy.pos), 1 / Math.max(dt, 1e-6));
  enemy.pos = next;
}

/** Puts a pod or plate on the ring of its boss. */
export function orbitOwner(part: PocketAceEnemy, owner: PocketAceEnemy, ringR: number, aheadM: number, dt: number): void {
  part.ageS += dt;
  part.flashS = Math.max(0, part.flashS - dt);
  part.orbit += 0.5 * dt;
  const grown = Math.min(1, part.ageS / ENTRY_S) * ringR;
  const at = { x: Math.cos(part.orbit) * grown, y: Math.sin(part.orbit) * grown, z: aheadM };
  moveTo(part, add(owner.pos, at), dt);
}
