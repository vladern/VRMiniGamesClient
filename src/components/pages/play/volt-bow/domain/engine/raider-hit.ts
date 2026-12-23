import { ARROW_R, RAIDERS } from '../volt-bow.constants';
import type { Raider, Vec3 } from '../volt-bow.types';
import { hitPlate, hitPost, hitSphere } from './hit-tests';
import type { RaiderHit } from './raider-hit.types';

/** The first part of a raider that an arrow meets on its way from `a` to `b`. */
export function raiderHit(a: Vec3, b: Vec3, { kind, pos }: Raider): RaiderHit | null {
  const { head, body, shield } = RAIDERS[kind];
  const hits: (RaiderHit | null)[] = [
    asHit('head', hitSphere(a, b, { ...pos, y: pos.y + head.y }, head.r + ARROW_R)),
    asHit('body', hitPost(a, b, pos, body.r + ARROW_R, body.top)),
  ];
  if (shield) {
    const middle = { x: pos.x, y: pos.y + (shield.top + shield.bottom) / 2, z: pos.z + shield.ahead };
    hits.push(asHit('shield', hitPlate(a, b, middle, shield.halfWidth, (shield.top - shield.bottom) / 2)));
  }
  return hits.reduce((first, hit) => (hit && (!first || hit.t < first.t) ? hit : first), null);
}

function asHit(part: RaiderHit['part'], t: number | null): RaiderHit | null {
  return t === null ? null : { part, t };
}
