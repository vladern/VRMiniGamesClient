/** One flame of a muzzle flash. It starts at the tip of the barrel, which looks at -Z. */
export interface FlashTongue {
  /** Unit vector; always forward. */
  dir: readonly [number, number, number];
  /** Metres. */
  length: number;
  /** Metres, at its widest point. */
  width: number;
  power: number;
  /** Different in every shot, so that no two flames are torn alike. */
  seed: number;
}

/** Shape of the flash of one gun. */
export interface FlashLook {
  /** For a gun whose shots are almost white; the others flash in the color of their shots. */
  color?: string;
  /** Seconds it stays on screen. */
  lastsS: number;
  /** Flames along the barrel, and the degrees between the first and the last: the same as its shots. */
  jets: number;
  jetFanDeg: number;
  jetLength: number;
  jetWidth: number;
  /** Shorter flames that open around the jets like a crown. */
  petals: number;
  petalLength: number;
  petalWidth: number;
  /** Degrees between the crown and the barrel. */
  petalDeg: number;
  sparks: number;
  /** Diameter of the glow, in metres. */
  glow: number;
  /** Diameter of the shock ring when it ends; 0 for none. */
  ring: number;
}
