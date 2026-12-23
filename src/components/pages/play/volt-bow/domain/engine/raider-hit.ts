import { ARROW_R, RAIDERS } from '../volt-bow.constants';
import type { Raider, Vec3 } from '../volt-bow.types';
import { hitPlate, hitPost, hitSphere } from './hit-tests';
import { eyeAt } from './raider-eye';
import { add, sub, turned } from './vec';
import type { RaiderHit } from './raider-hit.types';

/** The ball is small from afar: an arrow that grazes it counts. */
const NEAR_M = 0.06;
/** The eye bounces while the raider runs, and the place that counts doesn't: this makes up for it. */
const BOUNCE_M = 0.04;
/** Thin legs, with some forgiveness. */
const LEG_R = 0.05;

/** The first part of a raider that an arrow meets on its way from `from` to `to`. */
export function raiderHit(from: Vec3, to: Vec3, raider: Raider): RaiderHit | null {
  const { kind, pos, yaw } = raider;
  const { ball, more = [], eye, legs, shield, tanks } = RAIDERS[kind];
  // Seen from the raider, that looks to +Z.
  const [a, b] = [from, to].map((p) => add(pos, turned(sub(p, pos), -yaw)));
  const hits: (RaiderHit | null)[] = [
    asHit('eye', hitSphere(from, to, eyeAt(raider), eye.r + ARROW_R + BOUNCE_M)),
    ...[{ ...ball, z: 0 }, ...more].map(({ y, z, r }) => asHit('body', hitSphere(a, b, add(pos, { x: 0, y, z }), r + ARROW_R + NEAR_M))),
    ...legs.map(({ x, z }) => asHit('body', hitPost(a, b, add(pos, { x, y: 0, z }), LEG_R + ARROW_R, ball.y - ball.r / 2))),
  ];
  tanks?.places.forEach(({ turn }, tank) => {
    if (raider.spent.includes(tank)) return;
    const middle = add(pos, { x: Math.sin(turn) * tanks.out, y: tanks.y, z: Math.cos(turn) * tanks.out });
    const t = hitSphere(a, b, middle, tanks.r + ARROW_R);
    if (t !== null) hits.push({ part: 'tank', t, tank });
  });
  if (shield) {
    const middle = { x: pos.x, y: pos.y + (shield.top + shield.bottom) / 2, z: pos.z + shield.ahead };
    hits.push(asHit('shield', hitPlate(a, b, middle, shield.halfWidth, (shield.top - shield.bottom) / 2)));
  }
  return hits.reduce((first, hit) => (hit && (!first || hit.t < first.t) ? hit : first), null);
}

function asHit(part: RaiderHit['part'], t: number | null): RaiderHit | null {
  return t === null ? null : { part, t };
}
