import type { FrameLayout, ViewPart } from './frame-layout.types';

/** Where the picture is in the frame, and what it looks like. It changes if the film has black bars that come or go. */
export interface PictureShape {
  layout: FrameLayout;
  /** Proportions of the picture as it has to be seen. */
  aspect: number;
  /** The same with the bars. */
  fullAspect: number;
  /** The part of the frame for each eye: left, right. */
  views: [ViewPart, ViewPart];
}
