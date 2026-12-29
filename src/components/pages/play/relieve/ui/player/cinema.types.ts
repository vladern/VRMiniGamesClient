import type { ModelVariant } from '../../domain/ports/depth-estimator.port';
import type { FilmLayout } from '../scene/film-layer.types';
import type { BenchReport } from '../../domain/bench.types';

export interface CinemaOptions {
  variant: ModelVariant;
  /** Long side of the image the AI looks at, in pixels. */
  depthSide: number;
  /** Steps of the model handed to the GPU at once. */
  batch: number;
  /** Ceiling of depth maps per second, so the AI leaves GPU time for the room. */
  maxMapsPerSecond: number;
  /** Seconds of film whose depth is worked out before playing. 0 does it while it plays. */
  aheadSeconds: number;
  /** Depth maps per second of film when working ahead. */
  aheadMapsPerSecond: number;
  /** 0 to 1. */
  intensity: number;
  swapEyes: boolean;
  /** Gives the film a headset layer of its own, instead of drawing it as part of the room. */
  filmLayer: FilmLayout | 'off';
  minutes: number;
}

export interface CinemaEvents {
  onLoading(message: string): void;
  onStatus(lines: string[]): void;
  onReport(report: BenchReport): void;
  onError(message: string): void;
}
