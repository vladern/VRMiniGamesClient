import type { Bars } from './bars.types';
import type { FrameLayout } from './frame-layout.types';
import type { PictureShape } from './picture-shape.types';
import { viewAspect } from './view-aspect';
import { viewParts } from './view-parts';

export function pictureShape(layout: FrameLayout, width: number, height: number, bars?: Bars): PictureShape {
  return { layout, aspect: viewAspect(layout, width, height, bars), fullAspect: viewAspect(layout, width, height), views: viewParts(layout, bars) };
}
