/* Axes of a Quest controller in its own space, the same tilted ones that the A-Blast guns and the Pocket Ace ship use
   (copied, because sections don't import each other). */
export const HAND_FORWARD = { x: 0, y: -0.8944, z: -0.4472 } as const;
export const HAND_UP = { x: 0, y: 0.4472, z: -0.8944 } as const;
/** The arrow lies right over the fist that holds the bow. It matches ARROW_Z in scripts/blender/build_bow_gear.py. */
export const REST_OVER_GRIP_M = 0.06;
/** The fingers hold the arrow this far ahead of the middle of the controller. */
export const FINGERS_M = 0.035;
/** The tip of the arrow, or the hand itself, lights this close to the bowl. */
export const BOWL_REACH_M = 0.2;
