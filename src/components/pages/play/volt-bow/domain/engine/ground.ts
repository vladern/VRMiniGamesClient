import { SOLIDS } from '../yard-solids.constants';
import { CANAL_Y, SLOPES } from '../yard.constants';
import type { Vec3 } from '../volt-bow.types';
import type { Slope } from './hit-tests.types';

/** Something this much higher than a point still counts as under it. */
const STEP_M = 0.35;

/** Height of a slope over or under a point; null beside it. */
export function slopeY({ from, to, width }: Slope, { x, z }: Vec3): number | null {
  const wayX = to.x - from.x;
  const wayZ = to.z - from.z;
  const long = Math.hypot(wayX, wayZ);
  const t = ((x - from.x) * wayX + (z - from.z) * wayZ) / long ** 2;
  const aside = Math.abs((x - from.x) * wayZ - (z - from.z) * wayX) / long;
  return t < 0 || t > 1 || aside > width / 2 ? null : from.y + (to.y - from.y) * t;
}

/** The first floor under a point. */
export function groundY(at: Vec3): number {
  let y = CANAL_Y;
  const consider = (top: number): void => {
    if (top > y && top <= at.y + STEP_M) y = top;
  };
  for (const { min, max } of SOLIDS) if (at.x >= min.x && at.x <= max.x && at.z >= min.z && at.z <= max.z) consider(max.y);
  for (const slope of SLOPES) consider(slopeY(slope, at) ?? CANAL_Y);
  return y;
}
