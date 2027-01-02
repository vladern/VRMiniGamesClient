import {
  DEFLECTOR_MIN_ENERGY,
  DEFLECTOR_REFILL_PER_S,
  DEFLECT_COST,
  DEFLECT_DAMAGE,
  DEFLECT_SPEED,
} from '../ablast.constants';
import type { AblastBullet, AblastDeflectorPose, AblastEvent, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { kill } from './enemy-hits';
import { sweptDistance } from './swept-distance';

/** A returned shot goes to the enemy closest to where the disc points, within this cosine (about 35 degrees). */
const AIM_DOT = 0.82;
const FLASH_S = 0.22;

/** Raises or lowers the disc and refills it while lowered. */
export function updateDeflector(world: AblastWorld, dt: number): void {
  const { state } = world;
  if (!world.deflector) world.isDeflectorSpent = false;
  const needed = state.deflectorUp ? 0 : DEFLECTOR_MIN_ENERGY;
  state.deflectorUp = world.deflector !== null && !world.isDeflectorSpent && state.deflectorEnergy > needed;
  if (!state.deflectorUp) state.deflectorEnergy = Math.min(1, state.deflectorEnergy + DEFLECTOR_REFILL_PER_S * dt);
}

/**
 * Sends back the shots that reach the front of the disc, and destroys what flies into it: divers, spiders and webs.
 * Returns true when a bomb that went off took the last boss with it.
 */
export function deflectShots(world: AblastWorld, dt: number, events: AblastEvent[]): boolean {
  const { state, deflector } = world;
  if (!deflector) return false;
  for (const bullet of state.bullets) {
    if (!state.deflectorUp) return false;
    if (bullet.fromPlayer || !isInFront(deflector, bullet)) continue;
    if (sweptDistance(bullet, deflector.center, dt) > deflector.radius + bullet.radius) continue;
    sendBack(world, bullet, deflector);
    spend(world, events);
  }
  // A copy: a bomb takes others along.
  for (const enemy of [...state.enemies]) {
    if (!state.deflectorUp) return false;
    const { dive, radius, x, y, z } = enemy;
    if (!dive || !state.enemies.includes(enemy)) continue;
    if (!isInFront(deflector, { vx: dive.x, vy: dive.y, vz: dive.z })) continue;
    const { center } = deflector;
    if (Math.hypot(x - center.x, y - center.y, z - center.z) > deflector.radius + radius) continue;
    spend(world, events);
    if (kill(world, enemy, events)) return true;
  }
  return false;
}

function isInFront({ normal }: AblastDeflectorPose, { vx, vy, vz }: Pick<AblastBullet, 'vx' | 'vy' | 'vz'>): boolean {
  return vx * normal.x + vy * normal.y + vz * normal.z < 0;
}

function spend(world: AblastWorld, events: AblastEvent[]): void {
  const { state } = world;
  state.deflectFlash = FLASH_S;
  events.push({ type: 'deflect' });
  state.deflectorEnergy = Math.max(0, state.deflectorEnergy - DEFLECT_COST);
  if (state.deflectorEnergy > 1e-6) return;
  state.deflectorEnergy = 0;
  state.deflectorUp = false;
  world.isDeflectorSpent = true;
  events.push({ type: 'deflector-break' });
}

function sendBack(world: AblastWorld, bullet: AblastBullet, { center, normal }: AblastDeflectorPose): void {
  const dir = returnDirection(world, center, normal);
  Object.assign(bullet, {
    fromPlayer: true,
    x: center.x,
    y: center.y,
    z: center.z,
    vx: dir.x * DEFLECT_SPEED,
    vy: dir.y * DEFLECT_SPEED,
    vz: dir.z * DEFLECT_SPEED,
    radius: 0.28,
    color: '#7dfcff',
    ttl: 1.4,
    damage: DEFLECT_DAMAGE,
    pattern: false,
    solid: false,
    web: false,
  });
  world.state.shotsFired++;
}

function returnDirection(world: AblastWorld, from: Vec3, normal: Vec3): Vec3 {
  let best = normal;
  let bestDot = AIM_DOT;
  for (const enemy of world.state.enemies) {
    const to = { x: enemy.x - from.x, y: enemy.y - from.y, z: enemy.z - from.z };
    const length = Math.hypot(to.x, to.y, to.z) || 1;
    const dir = { x: to.x / length, y: to.y / length, z: to.z / length };
    const dot = dir.x * normal.x + dir.y * normal.y + dir.z * normal.z;
    if (dot <= bestDot) continue;
    best = dir;
    bestDot = dot;
  }
  return best;
}
