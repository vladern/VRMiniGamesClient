/** Black bars around the picture of a view: the share of it that they take on each side. They always come in equal pairs. */
export interface Bars {
  /** On the left, and as much on the right. */
  across: number;
  /** At the top, and as much at the bottom. */
  down: number;
}

/** Bars as one moment of the film shows them, on one axis. */
export interface BarSight {
  size: number;
  /** Whether the picture begins right there from end to end. If not, it may be a dark scene, or the text of the credits. */
  isSharp: boolean;
}

/** Null on an axis when the picture is too dark to tell. */
export type SeenBars = Record<keyof Bars, BarSight | null>;

/** A small copy of a frame, one byte per pixel. */
export interface GreyPicture {
  grey: Uint8Array;
  width: number;
  height: number;
}
