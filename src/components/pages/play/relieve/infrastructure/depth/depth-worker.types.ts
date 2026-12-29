import type * as ort from 'onnxruntime-web/webgpu';
import type { DepthMap, DepthOptions, DepthReady } from '../../domain/ports/depth-estimator.port';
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

export type DepthRequest = DepthInit | DepthJob;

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

/** The model, ready to run on the GPU. */
export interface DepthModel {
  session: ort.InferenceSession;
  preprocessor: FramePreprocessor;
  input: ort.Tensor;
  glance: Glance;
  output: DepthOutput;
}
