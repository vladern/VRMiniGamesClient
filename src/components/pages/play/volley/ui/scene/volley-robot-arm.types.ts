export interface YZ {
  y: number;
  z: number;
}

export interface ArmPose {
  /** Rotation of ArmR around x, radians. */
  shoulder: number;
  /** Rotation of ForearmR around x, radians (relative to ArmR). */
  elbow: number;
  /** True when the target was out of reach and the arm is stretched towards it. */
  clamped: boolean;
}
