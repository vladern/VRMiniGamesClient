/** A point of the screen: -1 is left or bottom, 1 is right or top. */
export interface ScreenSpot {
  x: number;
  y: number;
}

export interface SteeringOptions {
  start: ScreenSpot;
  /** Half screens per second with the keys or the pad. */
  keySpeed: number;
  /** How far from the middle it can go, up to 1. */
  edge: number;
}
