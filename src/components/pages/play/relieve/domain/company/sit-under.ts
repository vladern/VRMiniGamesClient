import { ROOM_PLAN } from '../room/room-plan';
import { seatPlace } from '../room/seat-place';
import type { Seat } from '../room/seat.types';
import { minus, plus, turned } from '../snacks/points';
import type { Point } from '../snacks/snacks.types';
import type { Pose, Sitting } from './company.types';
import { angleBetween, tipped, towards, unit } from './ways';

const DEGREES = Math.PI / 180;
/** How far a neck turns to a side. The shoulders do the rest. */
const NECK_TURN = 50 * DEGREES;
/** Share of a look to the side that the shoulders do anyway, and how fast. */
const SHOULDERS = { share: 0.35, speed: 5 };
/** A neck bends this much alone, then the back helps up to its own limit, and then there is no more. */
const NECK_BEND = { easy: 45 * DEGREES, most: 55 * DEGREES };
const BACK_BEND = 30 * DEGREES;
/** Metres from the floor of the row to the hips, where the back bends. */
const HIPS = 0.45;
/** Metres from the eyes of somebody to the end of their body, and how much it stretches to stay on the seat. */
const BODY = 0.54;
const STRETCH = { least: 0.8, most: 1.4 };

const UP: Point = { x: 0, y: 1, z: 0 };
const around = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));
const within = (value: number, most: number): number => Math.min(most, Math.max(-most, value));
const facing = (angle: number): Pose['turn'] => [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)];

/**
 * The body that goes with a head: it stays on the seat and joined to the neck, and helps when the neck can't turn or bend more.
 * `neck` goes from the eyes to the neck, and `shoulders` is where they looked before, or null the first time.
 */
export function sitUnder(head: Pose, seat: Seat, neck: Point, shoulders: number | null, seconds: number): Sitting {
  const place = seatPlace(seat);
  // The ear says where the head looks even when it looks straight down.
  const ear = turned({ x: 1, y: 0, z: 0 }, head.turn);
  const looks = Math.atan2(-ear.z, ear.x);
  const goal = place.turn + SHOULDERS.share * around(looks - place.turn);
  const eased = shoulders === null ? goal : shoulders + around(goal - shoulders) * Math.min(1, seconds * SHOULDERS.speed);
  const chest = looks + within(around(eased - looks), NECK_TURN);

  const crown = turned(UP, head.turn);
  const usual = plus({ x: place.x, y: 0, z: place.z }, turned(neck, facing(place.turn)));
  const away = minus(plus(head.at, turned(neck, head.turn)), usual);
  const leaning = unit({ x: away.x, y: ROOM_PLAN.eyeHeight + neck.y - HIPS, z: away.z });
  const seated = towards(UP, leaning, Math.min(angleBetween(UP, leaning), BACK_BEND));
  const helping = towards(seated, crown, angleBetween(seated, crown) - NECK_BEND.easy);
  const back = towards(UP, helping, Math.min(angleBetween(UP, helping), BACK_BEND));

  const reached = towards(back, crown, Math.min(angleBetween(back, crown), NECK_BEND.most));
  const headTurn = tipped(crown, reached, head.turn);
  const bodyTurn = tipped(UP, back, facing(chest));
  const joint = plus(head.at, turned(neck, headTurn));
  const length = BODY + neck.y;
  const wanted = (length + joint.y - (place.y + ROOM_PLAN.eyeHeight + neck.y)) / back.y / length;
  const stretch = Math.min(STRETCH.most, Math.max(STRETCH.least, wanted));
  const at = minus(joint, turned({ ...neck, y: neck.y * stretch }, bodyTurn));
  return { head: { at: head.at, turn: headTurn }, body: { at, turn: bodyTurn }, shoulders: chest, stretch };
}
