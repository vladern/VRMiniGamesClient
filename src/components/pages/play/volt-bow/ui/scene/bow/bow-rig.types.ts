import type { ThreeObject } from '../../../../../../shared/aframe/three.types';

/** The upper or the lower half of the bow. The marks are children of its limb. */
export interface BowSide {
  limb: ThreeObject;
  wheel: ThreeObject;
  /** Where the string leaves the wheel. */
  tip: ThreeObject;
  /** Where its cable leaves the wheel, and where the cable of the other half ends. */
  wind: ThreeObject;
  end: ThreeObject;
  /** The upper limb bends one way and the lower one the other. */
  way: 1 | -1;
  /** Length of its half of the string at rest, and what the wheel lets go at full draw. */
  long: number;
  slack: number;
}
