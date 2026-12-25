/** Radians. The camera looks down to the yard, and turns this much with the pointer at the border. */
export const PITCH = -0.2;
export const TURN = { x: 0.16, y: 0.62 } as const;
/** How much more it looks up while there are fireworks. */
export const TO_SKY = 0.24;
/** It turns to the gate while it falls. */
export const TO_GATE = -0.42;
/** From the middle of the head to the side where the string is drawn: a bit outside the eye, so that the string doesn't cover the ring of the bow. */
export const DRAW_SIDE_M = 0.044;
/** Degrees. `tall` is for phones held upright. */
export const FOV = { wide: 60, tall: 88, zoom: 9 } as const;
/** The bow, from the camera. */
export const BOW_AT = { x: 0.3, y: -0.2, z: -0.95 } as const;
