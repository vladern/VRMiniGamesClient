import type { AblastBullet, Vec3 } from '../ablast.types';

/** Closest distance from `target` to the path the bolt covered during the last `dt` seconds. */
export function sweptDistance(bolt: AblastBullet, target: Vec3, dt: number): number {
  const sx = bolt.vx * dt;
  const sy = bolt.vy * dt;
  const sz = bolt.vz * dt;
  const rx = bolt.x - target.x;
  const ry = bolt.y - target.y;
  const rz = bolt.z - target.z;
  const lenSq = sx * sx + sy * sy + sz * sz;
  // t = 0 is the current position, t = 1 the position one step ago.
  const t = lenSq > 0 ? Math.min(1, Math.max(0, (rx * sx + ry * sy + rz * sz) / lenSq)) : 0;
  return Math.hypot(rx - sx * t, ry - sy * t, rz - sz * t);
}
