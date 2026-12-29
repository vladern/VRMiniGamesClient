import type { BenchWindow } from '../../../domain/bench.types';
import type { ModelVariant } from '../../../domain/ports/depth-estimator.port';

/** What decides how much work the AI gives the GPU. */
export interface DepthSettings {
  variant: ModelVariant;
  depthSide: number;
  maxMapsPerSecond: number;
  batch: number;
}

/** A part of the work that is left out to see what it costs. */
export interface Trial {
  name: string;
  /** The AI goes on reading ahead. */
  hasAi: boolean;
  /** The depth follows what moves. */
  follows: boolean;
}

export interface TuningResult {
  trial: Trial;
  window: BenchWindow;
}
