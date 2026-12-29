import { ROOM_PLAN } from './room-plan';
import type { Seat, SeatPlace } from './seat.types';

export const BEST_SEAT: Seat = { row: 3, column: 5 };

export function seatPlace({ row, column }: Seat): SeatPlace {
  const { seatsPerRow, seatWidth, rowDepth, riser, firstRowZ, rowRadius } = ROOM_PLAN;
  const x = (column - (seatsPerRow - 1) / 2) * seatWidth;
  const turn = Math.asin(x / rowRadius);
  return { x, y: row * riser, z: firstRowZ + row * rowDepth - rowRadius * (1 - Math.cos(turn)), turn };
}
