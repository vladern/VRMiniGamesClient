import type { Parallax, ParallaxSettings } from './parallax.types';

/** On a normal screen both views never separate more than 2 % of the image width. */
const MAX_SEPARATION = 0.02;
/** In the headset, with the slider at the end. Films shot in 3D use 2 to 3 %, which is about the middle of the slider. */
const MAX_CINEMA_SEPARATION = 0.05;
/** Makes the first half of the slider give more than the second one. */
const CINEMA_CURVE = 0.55;
/** With this much behind the screen the eyes look straight ahead, as at the horizon. */
const HORIZON_METERS = 0.063;
/** How much farther apart they may look, about a quarter of a degree: metres of separation per metre of distance. */
const MAX_BEYOND_RATIO = 0.0044;
/** What comes out of the screen may cross the eyes a little over 2 degrees. */
const MAX_FRONT_RATIO = 0.04;

/**
 * On a big screen there is little room behind it: past a few centimetres the eyes would diverge. So what the
 * intensity asks for beyond that comes out in front, by bringing the plane of the screen farther into the scene.
 */
export function parallax({ intensity, screenPlane, viewing }: ParallaxSettings): Parallax {
  const strength = Math.min(1, Math.max(0, intensity));
  if (!viewing) return { separation: MAX_SEPARATION * strength, screenPlane };
  const { widthMeters, distanceMeters } = viewing;
  const behind = HORIZON_METERS + MAX_BEYOND_RATIO * distanceMeters;
  const meters = Math.min(behind + MAX_FRONT_RATIO * distanceMeters, MAX_CINEMA_SEPARATION * strength ** CINEMA_CURVE * widthMeters);
  return { separation: meters / widthMeters, screenPlane: meters > 0 ? Math.min(screenPlane, behind / meters) : screenPlane };
}
