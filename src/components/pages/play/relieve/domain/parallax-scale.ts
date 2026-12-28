import type { ParallaxSettings } from './parallax.types';

/** Limit from the specification: both views never separate more than 2 % of the image width. */
const MAX_SEPARATION = 0.02;
/** Eyes can't comfortably diverge, so the background may not separate more than narrow-set eyes do. */
const MAX_BEHIND_METERS = 0.058;

/** Separation between both views, as a fraction of the image width, for the whole depth range. */
export function parallaxScale({ intensity, screenPlane, screenWidthMeters }: ParallaxSettings): number {
  const wanted = MAX_SEPARATION * Math.min(1, Math.max(0, intensity));
  if (screenWidthMeters === null || screenPlane <= 0) return wanted;
  return Math.min(wanted, MAX_BEHIND_METERS / screenWidthMeters / screenPlane);
}
