import type { Vec3 } from '../volt-bow.types';

/** How the two hands hold the bow. */
export interface BowDraw {
  /** From 0 to 1. */
  pull: number;
  /** From the string hand to the bow: where the arrow points. */
  dir: Vec3;
  /** Where the string is held. It never goes further back than a full draw. */
  nock: Vec3;
}
