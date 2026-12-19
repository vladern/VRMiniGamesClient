/** A colored box of a bigger shape. */
export interface ColorBox {
  readonly size: readonly [number, number, number];
  readonly at: readonly [number, number, number];
  readonly color: string;
  /** Turn around X, in radians. */
  readonly tilt?: number;
}
