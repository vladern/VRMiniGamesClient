import type { Vec3 } from '../volt-bow.types';

export interface DrawingHands {
  /** Point of the bow the arrow lies on. */
  rest: Vec3;
  /** The hand on the string. */
  hand: Vec3;
  eye: Vec3;
  /** Seconds since it took the string, and where the bow pointed then. */
  heldS: number;
  startDir: Vec3;
}

/** How the two hands hold the bow. */
export interface BowDraw {
  /** From 0 to 1. */
  pull: number;
  /** Where the arrow points. */
  dir: Vec3;
}
