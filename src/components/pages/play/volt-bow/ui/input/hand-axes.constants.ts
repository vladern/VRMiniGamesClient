/* Axes of a Quest controller in its own space, the same tilted ones that the A-Blast guns and the Pocket Ace ship use
   (copied, because sections don't import each other). */
export const HAND_FORWARD = { x: 0, y: -0.8944, z: -0.4472 } as const;
export const HAND_UP = { x: 0, y: 0.4472, z: -0.8944 } as const;
/** The arrow rests this far over the hand that holds the bow. */
export const REST_OVER_GRIP_M = 0.095;
/** From the nock to the tip of an arrow. */
export const ARROW_LENGTH_M = 0.745;
/** The tip of the arrow, or the hand itself, lights this close to the bowl. */
export const BOWL_REACH_M = 0.2;
