/** Radians. The camera looks down to the street, and turns this much with the pointer at the border. */
export const PITCH = -0.13;
export const TURN = { x: 0.16, y: 0.34 } as const;
/** Degrees. `tall` is for phones held upright. */
export const FOV = { wide: 60, tall: 88, zoom: 9 } as const;
/** The bow, from the camera. */
export const BOW_AT = { x: 0.3, y: -0.2, z: -0.95 } as const;
