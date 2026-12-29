import { ROOM_PLAN } from '../room/room-plan';
import type { Seat } from '../room/seat.types';

/** Sitting in another row feels farther than some seats aside. */
const ROW_STEP = 3;

/** The seat somebody wants, or the free one that is nearest. */
export function freeSeat(wanted: Seat, taken: readonly Seat[]): Seat {
  let best = wanted;
  let least = Infinity;
  for (let row = 0; row < ROOM_PLAN.rows; row++) {
    for (let column = 0; column < ROOM_PLAN.seatsPerRow; column++) {
      if (taken.some((seat) => seat.row === row && seat.column === column)) continue;
      const far = Math.abs(row - wanted.row) * ROW_STEP + Math.abs(column - wanted.column);
      if (far >= least) continue;
      least = far;
      best = { row, column };
    }
  }
  return best;
}
