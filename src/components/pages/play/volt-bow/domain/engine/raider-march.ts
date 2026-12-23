import { BLOW_EVERY_S, RAIDERS } from '../volt-bow.constants';
import type { Raider, RaiderKind, RaiderSpec, RouteId } from '../volt-bow.types';
import { DECK } from '../yard.constants';
import { firstBlowS, stopsAt } from './cannon';
import { routeLength, routePoint } from './route';

/** Free room between two raiders, besides their bodies. */
const ROOM_M = 0.3;
/** Cosine of the widest angle that still counts as ahead. */
const AHEAD = 0.6;
/** Raiders stop this far from an open bridge. */
const EDGE_M = 0.7;
const BIG_LANE = 0.3;

export function newRaider(id: number, kind: RaiderKind, route: RouteId, lane: number, rush: number): Raider {
  const { hp, speed, cannon } = RAIDERS[kind];
  // The big ones need all the width of the bridge.
  const side = cannon ? lane * BIG_LANE : lane;
  return { id, kind, route, at: 0, ...routePoint(route, 0, side), hp, speed: speed * rush, lane: side, walked: 0, isAttacking: false, blowS: firstBlowS(kind), hurtS: 9, frozenS: 0, spent: [] };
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
    raider.frozenS = Math.max(0, raider.frozenS - dt);
    if (raider.frozenS > 0) return;
    const left = Math.max(0, metersLeft(raider) - stopsAt(raider.kind));
    const step = Math.min(raider.speed * dt, left);
    const next = routePoint(raider.route, raider.at + step, raider.lane);
    const isAtEdge = isBridgeOpen && raider.route === 'bridge' && raider.pos.z <= DECK.from && next.pos.z > DECK.from - EDGE_M;
    if (step > 0 && !isAtEdge && !inOrder.slice(0, i).some((other) => isInTheWay(raider, next.pos, other))) {
      raider.at += step;
      raider.walked += step;
      Object.assign(raider, next);
    }
    raider.isAttacking = left - step < 0.02;
    if (!raider.isAttacking) return;
    raider.blowS -= dt;
    if (raider.blowS > 0) return;
    raider.blowS += RAIDERS[raider.kind].cannon?.chargeS ?? BLOW_EVERY_S;
    blows.push(raider);
  });
  return blows;
}

/** Only who is close and ahead stops a raider: one that comes from another way must not hold it from behind. */
function isInTheWay({ kind, pos, yaw }: Raider, next: Raider['pos'], other: Raider): boolean {
  // The others run past a machine that has stopped to shoot.
  if (other.isAttacking && RAIDERS[other.kind].cannon) return false;
  const x = other.pos.x - next.x;
  const z = other.pos.z - next.z;
  if (Math.abs(other.pos.y - pos.y) > 1.5) return false;
  const far = Math.hypot(x, z);
  /** 1 when it is right in front, 0 at the edge of what counts as ahead. */
  const inLine = ((x * Math.sin(yaw) + z * Math.cos(yaw)) / far - AHEAD) / (1 - AHEAD);
  const halfOf = ({ wide, long = wide }: RaiderSpec): number => wide + (long - wide) * inLine;
  return inLine > 0 && far < halfOf(RAIDERS[kind]) + halfOf(RAIDERS[other.kind]) + ROOM_M;
}
