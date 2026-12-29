import type { Matrix4 } from 'three';
import { ROOM_PLAN } from '../../../domain/room/room-plan';
import { seatPlace } from '../../../domain/room/seat-place';
import type { Seat } from '../../../domain/room/seat.types';
import { THREE } from '../three';

/** Where who looks in the mirror sees themselves, in metres from their eyes: beside the panel, not behind it. */
const SEEN = { side: 0.85, ahead: 0.8 };

/** Takes somebody in that seat to their image in a mirror that turns to them. */
export function mirrorAt(seat: Seat): Matrix4 {
  const { x, y, z, turn } = seatPlace(seat);
  const eyes = [x, y + ROOM_PLAN.eyeHeight, z] as const;
  const step = (): Matrix4 => new THREE.Matrix4();
  return step()
    .makeTranslation(...eyes)
    .multiply(step().makeRotationY(turn))
    .multiply(step().makeTranslation(SEEN.side, 0, -SEEN.ahead))
    .multiply(step().makeRotationY(-Math.atan2(SEEN.side, SEEN.ahead)))
    .multiply(step().makeScale(1, 1, -1))
    .multiply(step().makeRotationY(-turn))
    .multiply(step().makeTranslation(-eyes[0], -eyes[1], -eyes[2]));
}
