import type { Texture, WebGLRenderer } from 'three';
import type { FrameLayout } from '../../../domain/film/frame-layout.types';
import type { PictureShape } from '../../../domain/film/picture-shape.types';
import type { Loading } from '../../../domain/watched/loading-card.types';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import type { KeptDepth } from '../../../domain/ports/kept-depth.port';

export interface FilmPicture {
  image: Texture;
  depthMap: Texture | null;
  /** Goes up when the picture or its depth changes, so nobody draws the same thing twice. */
  version: number;
}

export type ReelPhase = 'preparing' | 'waiting' | 'playing' | 'paused' | 'ended';

export interface ReelParts {
  renderer: WebGLRenderer;
  /** Null when this browser can't run the AI. */
  newDepth: (() => DepthEstimator) | null;
  /** Where the depth of a film waits for the next time. */
  keptDepth: KeptDepth;
  /** How far the AI is from being here. */
  onLoading(loading: Loading): void;
  /** The film can't go on. */
  onBroken(message: string): void;
  /** The film goes on in 2D. */
  onDepthLost(message: string): void;
  /** The film turned out to be 3D already. */
  onLayout(layout: FrameLayout): void;
}

/** What the cinema shows, moving or still. */
export interface Reel {
  readonly shape: PictureShape;
  readonly phase: ReelPhase;
  /** Whether it plays, or will as soon as it can. */
  readonly wantsPlay: boolean;
  /** Seconds. Both are 0 in a photo. */
  readonly position: number;
  readonly duration: number;
  prepare(): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  seek(time: number): void;
  /** Called on every frame, with the intensity of the 3D and the time of the refresh. Null until there is something to see. */
  update(now: number, intensity: number, refreshAt?: number): FilmPicture | null;
  dispose(): void;
}
