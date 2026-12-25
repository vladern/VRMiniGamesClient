/* Distances and times of the bow of Longbow, from the scripts and prefabs that Valve published with the SteamVR plugin (BSD-3). */

/** From the point where the arrow lies on the bow to its string at rest. */
export const STRING_REST_M = 0.186;
/** How far the string goes back from its rest. */
export const FULL_DRAW_M = 0.5;
/** The arrow can be nocked with the hand this close to the string. */
export const NOCK_M = 0.1;
/** Between these distances the arrow leaves the hand little by little and lines up with the bow. */
export const ALIGN_FROM_M = 0.15;
export const ALIGN_TO_M = 0.08;
/**
 * At full draw the string is taken up to this much closer to its place under the eye that aims, like the hand that rests
 * under the chin of an archer: from there the ring of the bow is in line with whatever is 7 to 21 meters away.
 */
export const TO_EYE_M = 0.09;
export const UNDER_EYE_M = 0.13;
/** The bow turns from the hand to the string, and back, in this time. */
export const TURN_S = 0.15;
/** A new arrow comes to the hand this long after each shot. */
export const NEXT_ARROW_S = 0.5;
