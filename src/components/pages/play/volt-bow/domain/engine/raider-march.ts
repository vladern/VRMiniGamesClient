import { BLOW_EVERY_S, RAIDERS } from '../volt-bow.constants';
import type { Raider, RaiderKind, RouteId } from '../volt-bow.types';
import { DECK } from '../yard.constants';
import { routeLength, routePoint } from './route';

/** Free room between two raiders, besides their bodies. */
const ROOM_M = 0.3;
/** Raiders stop this far from an open bridge. */
const EDGE_M = 0.7;

export function newRaider(id: number, kind: RaiderKind, route: RouteId, lane: number, rush: number): Raider {
  const { hp, speed } = RAIDERS[kind];
  return { id, kind, route, at: 0, ...routePoint(route, 0, lane), hp, speed: speed * rush, lane, walked: 0, isAttacking: false, blowS: BLOW_EVERY_S * 0.6, hurtS: 9 };
}

/** Meters that a raider still has to walk to the gate. */
export const metersLeft = ({ route, at }: Raider): number => routeLength(route) - at;

/** Moves everyone one step. Returns the ones that hit the gate now. */
export function march(raiders: Raider[], dt: number, isBridgeOpen: boolean): Raider[] {
  const blows: Raider[] = [];
  // The ones closer to the gate go first, so that the rest can queue behind them.
  const inOrder = [...raiders].sort((a, b) => metersLeft(a) - metersLeft(b));
  inOrder.forEach((raider, i) => {
    raider.hurtS += dt;
    const step = Math.min(raider.speed * dt, metersLeft(raider));
    const next = routePoint(raider.route, raider.at + step, raider.lane);
    const isAtEdge = isBridgeOpen && raider.route === 'bridge' && raider.pos.z <= DECK.from && next.pos.z > DECK.from - EDGE_M;
    if (step > 0 && !isAtEdge && !inOrder.slice(0, i).some((other) => isInTheWay(raider, next.pos, other))) {
      raider.at += step;
      raider.walked += step;
      Object.assign(raider, next);
    }
    raider.isAttacking = metersLeft(raider) < 0.02;
    if (!raider.isAttacking) return;
    raider.blowS -= dt;
    if (raider.blowS > 0) return;
    raider.blowS += BLOW_EVERY_S;
    blows.push(raider);
  });
  return blows;
}

/** Only who is close and ahead stops a raider: one that comes from another way must not hold it from behind. */
function isInTheWay({ kind, pos, yaw }: Raider, next: Raider['pos'], other: Raider): boolean {
  const x = other.pos.x - next.x;
  const z = other.pos.z - next.z;
  if (Math.abs(other.pos.y - pos.y) > 1.5) return false;
  const room = RAIDERS[kind].body.r + RAIDERS[other.kind].body.r + ROOM_M;
  const isAhead = x * Math.sin(yaw) + z * Math.cos(yaw) > Math.hypot(x, z) * 0.6;
  return isAhead && Math.hypot(x, z) < room;
}
