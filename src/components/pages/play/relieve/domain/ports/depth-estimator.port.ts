import type { DepthSpan } from '../film/depth-span.types';

export type ModelVariant = 'fp16' | 'fp32';

export interface DepthOptions {
  variant: ModelVariant;
  width: number;
  height: number;
  /** The maps are kept and shown later, so each comes in a span of its own instead of blended with the ones before it. */
  isAhead: boolean;
  /** Steps of the model handed to the GPU at once. With fewer, it can draw the room in between. */
  batch: number;
}

/** Where the model came from. `unkept` is the network too, but this device couldn't keep it for the next time. */
export type ModelOrigin = 'device' | 'network' | 'unkept';

export interface DepthReady {
  gpu: string;
  loadMs: number;
  origin: ModelOrigin;
  /** What happened on the way to the model, to find out why it wasn't on the device. */
  steps: string[];
}

export interface DepthMap {
  id: number;
  width: number;
  height: number;
  /** One byte per pixel: 255 is the nearest point and 0 the farthest. */
  data: Uint8Array<ArrayBuffer>;
  /** What 0 and 255 stand for, to compare it with other maps of its shot. */
  span: DepthSpan;
  inferenceMs: number;
  /** Changes of shot seen so far. */
  cuts: number;
}

/** Where the estimators come from. */
export interface DepthEstimators {
  warm(): Promise<void>;
  take(): DepthEstimator;
  cool(): void;
}

/** Works out how far each part of a video frame is. Takes one frame at a time. */
export interface DepthEstimator {
  readonly idle: boolean;
  onMap: (map: DepthMap) => void;
  onError: (message: string) => void;
  start(options: DepthOptions, onProgress: (loaded: number, total: number) => void): Promise<DepthReady>;
  /** Takes ownership of the frame. Without `startsShot` it finds out by itself if the frame is of another shot than the last. */
  send(id: number, frame: VideoFrame, startsShot?: boolean): void;
  /** Pauses between small pieces of work, `rest` times what each one takes, to leave room for others. Null goes as fast as it can. */
  ease(rest: number | null): void;
  dispose(): void;
}
