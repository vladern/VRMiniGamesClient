import type { ModelVariant } from '../../domain/ports/depth-estimator.port';
import type { BenchReport, Engine } from '../../domain/bench.types';

export interface CinemaOptions {
  engine: Engine;
  variant: ModelVariant;
  /** Long side of the image the AI looks at, in pixels. */
  depthSide: number;
  /** Ceiling of depth maps per second, so the AI leaves GPU time for the room. */
  maxMapsPerSecond: number;
  /** 0 to 1. */
  intensity: number;
  swapEyes: boolean;
  /** Draws at about the resolution of the headset's panels, which costs GPU time. */
  sharp: boolean;
  minutes: number;
}

export interface CinemaEvents {
  onLoading(message: string): void;
  onStatus(lines: string[]): void;
  onReport(report: BenchReport): void;
  onError(message: string): void;
}
