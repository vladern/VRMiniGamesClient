import type { Likeness } from './likeness.types';

/** How the file itself holds the picture: a normal one, or one view for each eye. */
export type FrameLayout = 'mono' | 'side-by-side' | 'over-under';

export interface LayoutClues {
  name: string;
  width: number;
  height: number;
  likeness: Likeness;
}

/** Where a view is in the frame, as fractions of it, with the origin at the bottom left. */
export interface ViewPart {
  width: number;
  height: number;
  x: number;
  y: number;
}
