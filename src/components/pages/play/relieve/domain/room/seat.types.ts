export interface Seat {
  /** 0 is the row next to the screen. */
  row: number;
  /** 0 is the seat farthest to the left, looking at the screen. */
  column: number;
}

/** Where a seat is, on its floor. `turn` is the angle around the vertical axis, in radians. */
export interface SeatPlace {
  x: number;
  y: number;
  z: number;
  turn: number;
}
