/**
 * Measurements of the cinema, in metres. The middle of the screen is at x = 0, z = 0 and the seats look towards -z.
 * `scripts/relieve-room/build_room.py` builds the room with these same figures.
 */
export const ROOM_PLAN = {
  rows: 6,
  seatsPerRow: 11,
  seatWidth: 0.92,
  rowDepth: 1.4,
  riser: 0.42,
  firstRowZ: 6,
  /** The rows bend around the screen. */
  rowRadius: 24,
  eyeHeight: 1.18,
} as const;
