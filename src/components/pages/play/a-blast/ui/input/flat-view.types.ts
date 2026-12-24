import type { Vec3 } from '../../domain/ablast.types';

/** How a flat screen shows the arena. */
export interface FlatView {
  /** Where it looks from. */
  eye: Vec3;
  /** What it shows to each side of its middle, and above or below it, 1 m away. */
  halfWidth: number;
  halfHeight: number;
  /** Height of the horizon on the screen, from the top, in percent. */
  horizon: number;
}
