import { STUCK_S } from '../volt-bow.constants';
import type { Arrow, Lantern, LooseArrow, Raider, RaiderKind, RouteId, Shot, StuckArrow, Vec3, VoltBowEvent, VoltBowEventType } from '../volt-bow.types';
import { routePoint } from '../engine/route';
import type { ArcherPose, Tuple } from './coop.types';

/* Everything goes as short lists of numbers: a wave with sixteen machines has to fit in very few network packets. */

const KINDS: readonly RaiderKind[] = ['grunt', 'guard', 'brute'];
const ROUTES: readonly RouteId[] = ['ramp', 'bridge', 'canal'];
/** The order is part of the format: add new ones at the end. */
const EVENTS: readonly VoltBowEventType[] = [
  'shot', 'gong', 'wave', 'wave-clear', 'hurt', 'blocked', 'raider-down', 'blast', 'ground', 'ricochet', 'lantern-down', 'bridge-open',
  'block-drop', 'block-land', 'gate-hit', 'cannon-charge', 'cannon', 'frozen', 'charged', 'streak-lost', 'gameover', 'record',
];
const NONE = -1;
const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 };

const short = (value: number): number => Math.round(value * 1000) / 1000;
const flat = ({ x, y, z }: Vec3): number[] => [short(x), short(y), short(z)];
const vec = (list: Tuple, from: number): Vec3 => ({ x: list[from], y: list[from + 1], z: list[from + 2] });
const bits = (places: readonly number[]): number => places.reduce((sum, place) => sum | (1 << place), 0);
const places = (sum: number): number[] => Array.from({ length: 8 }, (_, i) => i).filter((i) => sum & (1 << i));

/** Its place and where it looks come from its way: the guest works them out. */
export const raiderTuple = ({ id, kind, route, at, lane, hp, speed, walked, isAttacking, blowS, hurtS, frozenS, spent, slot }: Raider): Tuple =>
  [id, KINDS.indexOf(kind), ROUTES.indexOf(route), short(at), short(lane), hp, short(speed), short(walked), Number(isAttacking), short(blowS), short(Math.min(9, hurtS)), short(frozenS), bits(spent), slot ?? NONE];

export function toRaider([id, kind, route, at, lane, hp, speed, walked, isAttacking, blowS, hurtS, frozenS, spent, slot]: Tuple): Raider {
  const way = ROUTES[route];
  return { id, kind: KINDS[kind], route: way, at, lane, ...routePoint(way, at, lane), hp, speed, walked, isAttacking: isAttacking === 1, blowS, hurtS, frozenS, spent: places(spent), slot: slot >= 0 ? slot : null };
}

export const arrowTuple = ({ id, shot, archer, isCharged, ageS, pos, vel, dir }: Arrow): Tuple => [id, shot, archer, Number(isCharged), short(ageS), ...flat(pos), ...flat(vel), ...flat(dir)];

export function toArrow(list: Tuple): Arrow {
  const [id, shot, archer, isCharged, ageS] = list;
  return { id, shot, archer, isCharged: isCharged === 1, ageS, pos: vec(list, 5), vel: vec(list, 8), dir: vec(list, 11), turn: ORIGIN, from: vec(list, 5) };
}

export const stuckTuple = ({ id, raider, leftS, pos, dir }: StuckArrow): Tuple => [id, raider ?? NONE, short(leftS), ...flat(pos), ...flat(dir)];

export function toStuck(list: Tuple): StuckArrow {
  const [id, raider, leftS = STUCK_S] = list;
  return { id, raider: raider === NONE ? null : raider, leftS, pos: vec(list, 3), dir: vec(list, 6) };
}

export const looseTuple = ({ id, leftS, pos, vel, dir, turn }: LooseArrow): Tuple => [id, short(leftS), ...flat(pos), ...flat(vel), ...flat(dir), ...flat(turn)];

export const toLoose = (list: Tuple): LooseArrow => ({ id: list[0], leftS: list[1], pos: vec(list, 2), vel: vec(list, 5), dir: vec(list, 8), turn: vec(list, 11) });

export const lanternTuple = ({ id, heading, ageS, pos }: Lantern): Tuple => [id, heading, short(ageS), ...flat(pos)];

export const toLantern = (list: Tuple): Lantern => ({ id: list[0], heading: list[1] < 0 ? -1 : 1, ageS: list[2], pos: vec(list, 3) });

export const eventTuple = ({ type, archer, points, pull, isEyeHit, raider, at, dir }: VoltBowEvent): Tuple => [
  EVENTS.indexOf(type), archer ?? NONE, points ?? NONE, short(pull ?? NONE), Number(isEyeHit ?? false), raider?.id ?? NONE, raider ? KINDS.indexOf(raider.kind) : NONE,
  ...(at ? flat(at) : []), ...(at && dir ? flat(dir) : []),
];

export function toEvent(list: Tuple): VoltBowEvent {
  const [type, archer, points, pull, isEyeHit, raider, kind] = list;
  return {
    type: EVENTS[type],
    isEyeHit: isEyeHit === 1,
    ...(archer !== NONE && { archer }),
    ...(points !== NONE && { points }),
    ...(pull !== NONE && { pull }),
    ...(raider !== NONE && { raider: { id: raider, kind: KINDS[kind] } }),
    ...(list.length > 7 && { at: vec(list, 7) }),
    ...(list.length > 10 && { dir: vec(list, 10) }),
  };
}

export const shotTuple = ({ pull, isCharged, pos, dir, up }: Shot): Tuple => [short(pull), Number(isCharged), ...flat(pos), ...flat(dir), ...(up ? flat(up) : [])];

export const toShot = (list: Tuple): Shot => ({ pull: list[0], isCharged: list[1] === 1, pos: vec(list, 2), dir: vec(list, 5), ...(list.length > 8 && { up: vec(list, 8) }) });

export function poseTuple({ eye, ahead, bow }: ArcherPose): Tuple {
  if (!bow) return [...flat(eye), ...flat(ahead)];
  const { rest, forward, up, pull, isCharged, isMirrored, hand, arrow } = bow;
  return [...flat(eye), ...flat(ahead), ...flat(rest), ...flat(forward), ...flat(up), short(pull), Number(isCharged), Number(isMirrored), ...flat(hand), ...(arrow ? flat(arrow) : [])];
}

export function toPose(list: Tuple): ArcherPose {
  const pose = { eye: vec(list, 0), ahead: vec(list, 3) };
  if (list.length < 21) return { ...pose, bow: null };
  return {
    ...pose,
    bow: { rest: vec(list, 6), forward: vec(list, 9), up: vec(list, 12), pull: list[15], isCharged: list[16] === 1, isMirrored: list[17] === 1, hand: vec(list, 18), arrow: list.length > 21 ? vec(list, 21) : null },
  };
}
