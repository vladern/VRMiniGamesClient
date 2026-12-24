import { SOLIDS } from '../yard-solids.constants';
import { DECK_SLOPE, SLOPES, TARGETS, TARGET_R } from '../yard.constants';
import { ARROW_R, BATTERY_H, BATTERY_R, GONG, GONG_R, LANTERN_R } from '../volt-bow.constants';
import type { Vec3 } from '../volt-bow.types';
import type { ArrowHit, ArrowTarget, YardNow } from './arrow-target.types';
import { hitPost, hitSlope, hitSolid, hitSphere } from './hit-tests';
import { raiderHit } from './raider-hit';
import { isBridgeOpen } from './traps';
import { along } from './vec';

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
  for (const solid of SOLIDS) {
    const hit = hitSolid(from, to, solid);
    if (hit) consider(hit.t, { what: 'yard', normal: hit.normal });
  }
  for (const slope of isBridgeOpen(traps) ? SLOPES : [...SLOPES, DECK_SLOPE]) {
    const hit = hitSlope(from, to, slope);
    if (hit) consider(hit.t, { what: 'yard', normal: hit.normal });
  }
  for (const id of ['bridge', 'block'] as const) {
    if (traps[id] === null && status === 'wave') consider(hitSphere(from, to, TARGETS[id], TARGET_R), { what: 'trap', id });
  }
  for (const raider of raiders) {
    const hit = raiderHit(from, to, raider);
    if (hit) consider(hit.t, { what: 'raider', raider, hit });
  }
  for (const battery of batteries) if (battery.isWhole) consider(hitPost(from, to, battery.pos, BATTERY_R, BATTERY_H), { what: 'battery', battery });
  for (const lantern of lanterns) consider(hitSphere(from, to, lantern.pos, LANTERN_R + ARROW_R), { what: 'lantern', lantern });
  return found && first <= 1 ? { at: along(from, to, first), target: found } : null;
}
