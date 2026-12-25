import { blockAt, POSTS, SOLIDS } from '../yard-solids.constants';
import { BLOCK, DECK_SLOPE, SLOPES, TARGETS, TARGET_R } from '../yard.constants';
import { ARROW_R, BATTERY_H, BATTERY_R, GONG, GONG_R, LANTERN_R } from '../volt-bow.constants';
import type { Vec3 } from '../volt-bow.types';
import type { ArrowHit, ArrowTarget, YardNow } from './arrow-target.types';
import type { Solid } from './hit-tests.types';
import { hitPost, hitSlope, hitSolid, hitSphere } from './hit-tests';
import { raiderHit } from './raider-hit';
import { blockY, isBridgeOpen } from './traps';
import { along, sub, unit } from './vec';

/** No part of a raider is further than this from its feet, seen from above. */
const RAIDER_REACH_M = 2;

/** Whether the way can pass at less than `r` from a place, seen from above. */
const isNear = (from: Vec3, to: Vec3, { x, z }: { x: number; z: number }, r: number): boolean =>
  Math.min(from.x, to.x) - r <= x && Math.max(from.x, to.x) + r >= x && Math.min(from.z, to.z) - r <= z && Math.max(from.z, to.z) + r >= z;

/** What the arrow finds first between two points; null when the way is free. */
export function arrowTarget(from: Vec3, to: Vec3, { status, raiders, batteries, lanterns, traps }: YardNow): ArrowHit | null {
  let first = 2;
  let found: ArrowTarget | null = null;
  const consider = (t: number | null | undefined, target: ArrowTarget): void => {
    if (t === null || t === undefined || t >= first) return;
    first = t;
    found = target;
  };
  consider(hitSphere(from, to, GONG, GONG_R), { what: 'gong' });
  const considerSolid = (solid: Solid): void => {
    const hit = hitSolid(from, to, solid);
    if (hit) consider(hit.t, { what: 'yard', normal: hit.normal });
  };
  SOLIDS.forEach(considerSolid);
  // What needs more work is looked at only from close by.
  if (isNear(from, to, BLOCK, BLOCK.size)) considerSolid(blockAt(blockY(traps)));
  for (const { foot, r, height } of POSTS) {
    if (!isNear(from, to, foot, r)) continue;
    const t = hitPost(from, to, foot, r, height);
    if (t !== null) consider(t, { what: 'yard', normal: unit({ ...sub(along(from, to, t), foot), y: 0 }) });
  }
  for (const slope of isBridgeOpen(traps) ? SLOPES : [...SLOPES, DECK_SLOPE]) {
    const hit = hitSlope(from, to, slope);
    if (hit) consider(hit.t, { what: 'yard', normal: hit.normal });
  }
  for (const id of ['bridge', 'block'] as const) {
    // A target that has nothing to set off now is just one more thing in the yard.
    const isReady = traps[id] === null && status === 'wave';
    consider(hitSphere(from, to, TARGETS[id], TARGET_R), isReady ? { what: 'trap', id } : { what: 'yard', normal: { x: 0, y: 0, z: 1 } });
  }
  for (const raider of raiders) {
    const hit = isNear(from, to, raider.pos, RAIDER_REACH_M) && raiderHit(from, to, raider);
    if (hit) consider(hit.t, { what: 'raider', raider, hit });
  }
  for (const battery of batteries) if (battery.isWhole) consider(hitPost(from, to, battery.pos, BATTERY_R, BATTERY_H), { what: 'battery', battery });
  for (const lantern of lanterns) consider(hitSphere(from, to, lantern.pos, LANTERN_R + ARROW_R), { what: 'lantern', lantern });
  return found && first <= 1 ? { at: along(from, to, first), target: found } : null;
}
