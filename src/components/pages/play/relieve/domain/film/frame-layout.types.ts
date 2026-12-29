/** How the file itself holds the picture: a normal one, or one view for each eye. */
export type FrameLayout = 'mono' | 'side-by-side' | 'over-under';

export interface LayoutClues {
  name: string;
  width: number;
  height: number;
  /** How alike both halves are (-1 to 1) in several moments of the film. */
  acrossLikeness: readonly number[];
  downLikeness: readonly number[];
}

/** Where a view is in the frame, as fractions of it, with the origin at the bottom left. */
export interface ViewPart {
  width: number;
  height: number;
  x: number;
  y: number;
}
