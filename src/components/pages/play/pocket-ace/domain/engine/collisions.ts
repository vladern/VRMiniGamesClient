import type { Vec3 } from '../pocket-ace.types';
import { dot, distance, sub, add, scale } from './vec';

/** Shortest distance from point `p` to the segment from `a` to `b`. */
export function distanceToSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const lenSq = dot(ab, ab);
  const t = lenSq > 0 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / lenSq)) : 0;
  return distance(p, add(a, scale(ab, t)));
}

/** Distance from `p` to the path an object covered in the last `dt` seconds, moving at `vel`. */
export function sweptDistance(p: Vec3, pos: Vec3, vel: Vec3, dt: number): number {
  return distanceToSegment(p, sub(pos, scale(vel, dt)), pos);
}
