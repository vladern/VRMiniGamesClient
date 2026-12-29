export interface HallListener {
  x: number;
  y: number;
  z: number;
  /** Where the head looks and where its top points. */
  forward: [number, number, number];
  up: [number, number, number];
}
