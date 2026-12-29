import type { DataTexture, WebGLRenderTarget } from 'three';
import type { DepthSpan } from '../../domain/film/depth-span.types';
import type { ShotStart } from '../../domain/film/shot.types';
import type { StoredFrame } from './frame-store.types';

export interface StoredDepth extends StoredFrame {
  texture: DataTexture;
  span: DepthSpan;
  /** Where its shot starts, if it is the first map of it. */
  shot: ShotStart | null;
  /** Where the small copy of its frame is, or null if there is none. */
  mark: number | null;
}

/** A picture that was shown and its depth. */
export interface ShownDepth {
  refined: WebGLRenderTarget;
  /** The small copy in which movement is looked for. */
  small: WebGLRenderTarget;
  time: number;
  /** The first map of its shot, or null if it can't be told. */
  shot: StoredDepth | null;
}
