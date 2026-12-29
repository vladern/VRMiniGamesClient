import type { Texture } from 'three';
import type { ViewPart } from '../../domain/film/frame-layout.types';
import type { OutputMode } from '../../domain/film/picture-settings.types';

/** Everything it takes to draw the film for both eyes. */
export interface FilmView {
  image: Texture;
  depthMap: Texture | null;
  /** The part of the image for each eye: left, right. */
  parts: [ViewPart, ViewPart];
  /** Separation between both views as a fraction of the picture width. 0 is 2D, and negative swaps the eyes. */
  relief: number;
  screenPlane: number;
  captions: CaptionBox;
  /** 0 to 1: how much of the picture is left while it fades. */
  light: number;
}

export interface CaptionBox {
  texture: Texture;
  /** Left, bottom, right and top, as fractions of the picture. All 0 when there is nothing to read. */
  box: [number, number, number, number];
}

export interface FlatSettings {
  mode: OutputMode;
  isGrey: boolean;
  isSqueezed: boolean;
}
