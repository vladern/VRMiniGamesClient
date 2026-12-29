/** Measurements of the snacks, in metres. */
export const BUCKET = { height: 0.15, bottom: 0.054, top: 0.078 } as const;
/** It fits in the holder of the armrest. */
export const CUP = { height: 0.15, bottom: 0.034, top: 0.045 } as const;
/** From the base of the cup. */
export const STRAW_TIP = { x: -0.02, y: 0.225, z: 0.02 } as const;

/** Where they are kept, seen from the floor of the seat: one on each armrest. */
export const HOMES = {
  popcorn: { x: -0.38, y: 0.668, z: -0.3 },
  drink: { x: 0.38, y: 0.655, z: -0.33 },
} as const;
