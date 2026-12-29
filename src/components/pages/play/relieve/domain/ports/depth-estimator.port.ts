export type ModelVariant = 'fp16' | 'fp32';

export interface DepthOptions {
  variant: ModelVariant;
  width: number;
  height: number;
  /** 0 to 1, what a new map counts against the ones before it. */
  newWeight: number;
  /** Steps of the model handed to the GPU at once. With fewer, it can draw the room in between. */
  batch: number;
}

export interface DepthReady {
  gpu: string;
  loadMs: number;
}

export interface DepthMap {
  id: number;
  width: number;
  height: number;
  /** One byte per pixel: 255 is the nearest point and 0 the farthest. */
  data: Uint8Array<ArrayBuffer>;
  inferenceMs: number;
  /** Changes of shot seen so far. */
  cuts: number;
}

/** Works out how far each part of a video frame is. Takes one frame at a time. */
export interface DepthEstimator {
  readonly idle: boolean;
  onMap: (map: DepthMap) => void;
  onError: (message: string) => void;
  start(options: DepthOptions, onProgress: (loaded: number, total: number) => void): Promise<DepthReady>;
  /** Takes ownership of the frame. Without `startsShot` it finds out by itself if the frame is of another shot than the last. */
  send(id: number, frame: VideoFrame, startsShot?: boolean): void;
  dispose(): void;
}
