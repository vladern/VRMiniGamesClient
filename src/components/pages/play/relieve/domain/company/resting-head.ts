import { ROOM_PLAN } from '../room/room-plan';
import { seatPlace } from '../room/seat-place';
import type { Seat } from '../room/seat.types';
import type { Pose } from './company.types';

/** Somebody who sits still and looks at the screen. */
export function restingHead(seat: Seat): Pose {
  const { x, y, z, turn } = seatPlace(seat);
  return { at: { x, y: y + ROOM_PLAN.eyeHeight, z }, turn: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)] };
}
