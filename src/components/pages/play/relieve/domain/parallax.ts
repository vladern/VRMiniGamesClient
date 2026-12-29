import type { Parallax, ParallaxSettings } from './parallax.types';

/** Limit from the specification: both views never separate more than 2 % of the image width. */
const MAX_SEPARATION = 0.02;
/** Eyes can't comfortably diverge, so the background may not separate more than narrow-set eyes do. */
const MAX_BEHIND_METERS = 0.058;
/** What comes out of the screen may cross the eyes about 1 degree: metres of separation per metre of distance. */
const MAX_FRONT_RATIO = 0.0175;
/** A screen 10 m away needs more separation than one on a desk to look as deep, above all at the middle of the slider. */
const FAR_SCREEN_CURVE = 0.55;

/**
 * On a big screen there is little room behind it: past a few centimetres the eyes would diverge. So what the
 * intensity asks for beyond that comes out in front, by bringing the plane of the screen farther into the scene.
 */
export function parallax({ intensity, screenPlane, viewing }: ParallaxSettings): Parallax {
  const strength = Math.min(1, Math.max(0, intensity));
  if (!viewing) return { separation: MAX_SEPARATION * strength, screenPlane };
  const { widthMeters, distanceMeters } = viewing;
  const most = MAX_BEHIND_METERS + MAX_FRONT_RATIO * distanceMeters;
  const meters = Math.min(most, MAX_SEPARATION * strength ** FAR_SCREEN_CURVE * widthMeters);
  return { separation: meters / widthMeters, screenPlane: meters > 0 ? Math.min(screenPlane, MAX_BEHIND_METERS / meters) : screenPlane };
}
