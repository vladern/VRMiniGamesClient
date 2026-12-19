import { BALL_R, TABLE_HALF_W } from './table-pong.constants';

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Reflects a position moving along one axis between two rails at +-limit. */
export function reflectWithin(pos: number, limit: number): number {
  if (limit <= 0) return 0;
  const span = 4 * limit;
  let p = (((pos + limit) % span) + span) % span;
  if (p > 2 * limit) p = span - p;
  return p - limit;
}

/** Predicted ball x when it reaches the given z line, ignoring spin. Null if moving away. */
export function predictCrossingX(ballX: number, ballZ: number, vx: number, vz: number, lineZ: number): number | null {
  if (Math.abs(vz) < 1e-6) return null;
  const t = (lineZ - ballZ) / vz;
  if (t < 0) return null;
  return reflectWithin(ballX + vx * t, TABLE_HALF_W - BALL_R);
}
