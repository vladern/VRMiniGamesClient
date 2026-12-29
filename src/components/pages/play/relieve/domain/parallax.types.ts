/** The screen as the viewer has it in front, at real scale. */
export interface Viewing {
  widthMeters: number;
  distanceMeters: number;
}

export interface ParallaxSettings {
  /** 0 to 1. */
  intensity: number;
  /** Depth (0 far, 1 near) that the viewer wants exactly on the screen. */
  screenPlane: number;
  /** Null when the screen isn't seen at real scale. */
  viewing: Viewing | null;
}

export interface Parallax {
  /** Separation between both views, as a fraction of the image width, for the whole depth range. */
  separation: number;
  /** Depth that ends up on the screen. */
  screenPlane: number;
}
