import type { Vec3 } from '../pocket-ace.types';
import { add, basis, lerp, normalize, scale, sub, vec } from './vec';

const DEG = Math.PI / 180;

/** Point at `angle` from straight ahead (-Z), `dist` metres away on the floor plan, at height `y`. */
function onArc(angle: number, dist: number, y: number): Vec3 {
  return vec(Math.sin(angle) * dist, y, -Math.cos(angle) * dist);
}

/** Where an enemy appears: the far edge of the 200° front arc. */
export function spawnPoint(rng: () => number): Vec3 {
  return onArc((rng() * 2 - 1) * 100 * DEG, 2 + rng() * 0.2, 0.6 + rng() * 1.1);
}

/** Where a shooting enemy stops: closer and inside a 120° arc, so it stays in view. */
export function anchorPoint(rng: () => number): Vec3 {
  return onArc((rng() * 2 - 1) * 60 * DEG, 1.25 + rng() * 0.4, 1 + rng() * 0.9);
}

/** The boss holds the middle of the dome. */
export const BOSS_ANCHOR: Vec3 = vec(0, 1.5, -1.65);
export const BOSS_START: Vec3 = { ...BOSS_ANCHOR, z: -2.2 };

/** Pulls the way in to one side, so enemies arrive on a curve. */
export function bendPoint(from: Vec3, to: Vec3, rng: () => number): Vec3 {
  const { right, up } = basis(normalize(sub(to, from)));
  const side = (rng() < 0.5 ? -1 : 1) * (0.35 + rng() * 0.35);
  return add(lerp(from, to, 0.5), add(scale(right, side), scale(up, rng() * 0.35)));
}
