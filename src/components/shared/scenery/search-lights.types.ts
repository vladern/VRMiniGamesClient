/** A lamp on the city and how its beam moves. Angles in radians. */
export interface SearchLight {
  at: readonly [number, number, number];
  color: string;
  length: number;
  /** Middle of its swing: `lean` from the vertical towards `heading` (0 is -Z). */
  heading: number;
  lean: number;
  swing: number;
  speed: number;
}
