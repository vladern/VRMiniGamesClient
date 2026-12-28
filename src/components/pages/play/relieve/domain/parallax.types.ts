export interface ParallaxSettings {
  /** 0 to 1. */
  intensity: number;
  /** Depth (0 far, 1 near) that sits exactly on the screen. */
  screenPlane: number;
  /** Physical width of the screen, or null when it isn't seen at real scale. */
  screenWidthMeters: number | null;
}
