import { HEAD_CLEAR_R } from '../pocket-ace.constants';
import type { LaserSweep, PocketAceEnemy, PocketAceLaser, Vec3 } from '../pocket-ace.types';
import { add, basis, distance, dot, normalize, scale, sub } from './vec';

const DEG = Math.PI / 180;
const LASER_LENGTH = 2.9;
const LASER_WARNING_S = 1;
/** The first laser starts this far from the ship, so there is time to leave its plane. */
const START_RAD = -75 * DEG;

/**
 * Lasers that will sweep through the point where the ship is now. They all turn in one plane, tilted
 * at random, so moving out of that plane is always a way out.
 */
export function aimSweep(from: Vec3, ship: Vec3, arms: number, degPerS: number, rng: () => number): LaserSweep {
  const u = normalize(sub(ship, from));
  const { right, up } = basis(u);
  const tilt = (rng() * 2 - 1) * 50 * DEG;
  const v = add(scale(right, Math.cos(tilt)), scale(up, Math.sin(tilt)));
  return { u, v, angle: START_RAD, speed: degPerS * DEG, arms, isWarning: true, leftS: LASER_WARNING_S };
}

/** Runs the sweep of an enemy for `onS` seconds. Tells if it has just lit up; clears it when it ends. */
export function stepSweep(enemy: PocketAceEnemy, onS: number, dt: number): boolean {
  const sweep = enemy.laser;
  if (!sweep) return false;
  sweep.leftS -= dt;
  if (!sweep.isWarning) sweep.angle += sweep.speed * dt;
  if (sweep.leftS > 0) return false;
  if (!sweep.isWarning) {
    enemy.laser = null;
    return false;
  }
  sweep.isWarning = false;
  sweep.leftS = onS;
  return true;
}

/** The lasers of an enemy as they are now. They stop before the face of the player. */
export function lasersOf({ pos, radius, laser }: PocketAceEnemy, head: Vec3): PocketAceLaser[] {
  if (!laser) return [];
  return Array.from({ length: laser.arms }, (_, i) => {
    const angle = laser.angle + (i * Math.PI * 2) / laser.arms;
    const dir = add(scale(laser.u, Math.cos(angle)), scale(laser.v, Math.sin(angle)));
    const from = add(pos, scale(dir, radius * 0.8));
    return { from, to: add(from, scale(dir, reach(from, dir, head))), isWarning: laser.isWarning };
  });
}

function reach(from: Vec3, dir: Vec3, head: Vec3): number {
  const along = dot(sub(head, from), dir);
  const gap = distance(head, add(from, scale(dir, along)));
  if (along <= 0 || gap >= HEAD_CLEAR_R) return LASER_LENGTH;
  return Math.max(0.05, along - Math.sqrt(HEAD_CLEAR_R ** 2 - gap ** 2));
}
