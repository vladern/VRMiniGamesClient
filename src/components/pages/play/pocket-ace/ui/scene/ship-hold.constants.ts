/**
 * Direction the controller points, in its own space. Same tilted axis the Volt Akimbo guns use on Quest
 * (copied, because sections don't import each other). Check it on the headset.
 */
export const HAND_POINTING = { x: 0, y: -0.8944, z: -0.4472 } as const;

/** Roof of the ship in the controller's own space: square to HAND_POINTING, and level when the hand is. */
export const HAND_UP = { x: 0, y: 0.4472, z: -0.8944 } as const;

/** The ship floats this far ahead of the controller, so the hand never hides the core. */
export const SHIP_REACH_M = 0.1;

/** On a flat screen the ship sits this far in front of the camera, under the mouse. */
export const DESKTOP_REACH_M = 0.7;

/** Time constant of the smoothing that hides hand tremor, in seconds. */
export const SHIP_SMOOTHING_S = 0.025;
