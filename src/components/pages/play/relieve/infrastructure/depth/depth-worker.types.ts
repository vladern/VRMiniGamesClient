import type * as ort from 'onnxruntime-web/webgpu';
import type { DepthMap, DepthOptions, DepthReady } from '../../domain/ports/depth-estimator.port';
import type { BufferReader } from './buffer-reader';
import type { DepthOutput } from './depth-output';
import type { FramePreprocessor } from './frame-preprocessor';

export type DepthInit = DepthOptions & { type: 'init' };

export interface DepthJob {
  type: 'frame';
  id: number;
  frame: VideoFrame;
}

export type DepthRequest = DepthInit | DepthJob;

export type DepthResponse =
  | (DepthReady & { type: 'ready' })
  | (DepthMap & { type: 'map' })
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'error'; message: string; fatal: boolean };

/** The model, ready to run on the GPU. */
export interface DepthModel {
  session: ort.InferenceSession;
  preprocessor: FramePreprocessor;
  input: ort.Tensor;
  /** Reads the small picture the model looks at. */
  picture: BufferReader;
  output: DepthOutput;
  graphCapture: boolean;
}
