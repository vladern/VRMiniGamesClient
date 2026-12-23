import type { Vec3 } from '../volt-bow.types';

/** A box that stands square to the street. */
export interface Solid {
  min: Vec3;
  max: Vec3;
}

export interface SolidHit {
  /** Share of the way, from 0 to 1. */
  t: number;
  /** Out of the side it was hit on. */
  normal: Vec3;
}
