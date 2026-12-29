import type { BenchWindow } from '../../../domain/bench.types';
import type { ModelVariant } from '../../../domain/ports/depth-estimator.port';

/** What decides how much work the AI gives the GPU. */
export interface DepthSettings {
  variant: ModelVariant;
  depthSide: number;
  maxMapsPerSecond: number;
  batch: number;
}

export interface TuningResult {
  settings: DepthSettings;
  window: BenchWindow;
}
