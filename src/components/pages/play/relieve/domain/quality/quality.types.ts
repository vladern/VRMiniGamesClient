export interface QualityLevel {
  /** Long side of the picture the AI looks at, in pixels. */
  depthSide: number;
  /** Depth maps per second of film. */
  mapsPerSecond: number;
  /** Long side of the film as it is kept on the graphics chip, in pixels. */
  pictureSide: number;
}

export type QualityChoice = 'auto' | 'best' | 'balanced' | 'light';

/** How the last seconds went. */
export interface Strain {
  missedRefreshRatio: number;
  /** Seconds of film with their depth ready, or null if it doesn't apply. */
  aheadSeconds: number | null;
}
