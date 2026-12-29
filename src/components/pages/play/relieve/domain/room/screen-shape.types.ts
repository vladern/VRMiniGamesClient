/** What the viewer changed of the screen: 0 is as the room was built. */
export interface ScreenSettings {
  /** Steps bigger (or smaller, if negative). */
  size: number;
  /** Steps nearer. */
  nearer: number;
}

/** A real curved screen, in metres: part of an upright cylinder whose axis is on the side of the seats. */
export interface ScreenShape {
  width: number;
  height: number;
  radius: number;
  centerY: number;
  /** Where the middle of the screen is, along the room. */
  z: number;
}
