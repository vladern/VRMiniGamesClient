export interface PongBallPalette {
  coreEmissive: string;
  haloColor: string;
  haloEmissive: string;
  lightColor: string;
  trailColor: string;
  trailEmissive: string;
  intensity: number;
}

export interface PointerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TableCameraPose {
  /** Camera world height (m). */
  y: number;
  /** Camera world z (m). */
  z: number;
  /** Pitch around x in degrees; negative looks down. */
  pitchDeg: number;
  /** Vertical field of view in degrees. */
  fovDeg: number;
}
