import type { Vec3 } from '../volt-bow.types';

/** A box that stands square to the yard. */
export interface Solid {
  min: Vec3;
  max: Vec3;
}

/** A flat floor that goes up or down between two points of its middle. */
export interface Slope {
  from: Vec3;
  to: Vec3;
  width: number;
}

/** An upright pole that stands on `foot`. */
export interface Post {
  foot: Vec3;
  r: number;
  height: number;
}

export interface SolidHit {
  /** Share of the way, from 0 to 1. */
  t: number;
  /** Out of the side it was hit on. */
  normal: Vec3;
}
