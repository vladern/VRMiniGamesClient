import type * as ort from 'onnxruntime-web/webgpu';
import type { DepthMap, DepthOptions, DepthReady, ModelOrigin } from '../../domain/ports/depth-estimator.port';
import type { PictureArea } from '../../domain/picture-area.types';
import type { DepthOutput } from './depth-output';
import type { FramePreprocessor } from './frame-preprocessor';
import type { Glance } from './glance';

export type DepthInit = DepthOptions & { type: 'init' };

export interface DepthJob {
  type: 'frame';
  id: number;
  frame: VideoFrame;
  startsShot?: boolean;
}

/** How much to rest while it works. */
export interface DepthEase {
  type: 'ease';
  rest: number | null;
}

export type DepthRequest = DepthInit | DepthJob | DepthEase;

/** Something for the graphics chip that may have to wait. */
export interface QueueStep {
  run(): void;
  /** Whether it takes time there. */
  isWork: boolean;
}

export type DepthResponse =
  | (DepthReady & { type: 'ready' })
  | (DepthMap & { type: 'map' })
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'error'; message: string; fatal: boolean };

/** What a quick look at a frame tells. */
export interface Glimpse {
  area: PictureArea;
  /** How different it is from the one before. */
  change: number;
}

export interface LoadedModel {
  weights: Uint8Array;
  origin: ModelOrigin;
  steps: string[];
}

/** The model, ready to run on the GPU. */
export interface DepthModel {
  session: ort.InferenceSession;
  preprocessor: FramePreprocessor;
  input: ort.Tensor;
  glance: Glance;
  output: DepthOutput;
}
