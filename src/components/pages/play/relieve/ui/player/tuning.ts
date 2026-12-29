import type { DepthSettings, TuningResult } from './tuning.types';

/**
 * Without AI a Quest 3 never misses a refresh, and at 196 pixels it misses the fewest.
 * What is left to know is how much to give the GPU at once, and if a bigger picture fits then.
 */
export const TUNING_STEPS: readonly DepthSettings[] = [
  { variant: 'fp16', depthSide: 196, maxMapsPerSecond: 5, batch: 16 },
  { variant: 'fp16', depthSide: 196, maxMapsPerSecond: 5, batch: 4 },
  { variant: 'fp16', depthSide: 196, maxMapsPerSecond: 5, batch: 1 },
  { variant: 'fp16', depthSide: 196, maxMapsPerSecond: 3, batch: 16 },
  { variant: 'fp16', depthSide: 252, maxMapsPerSecond: 5, batch: 4 },
  { variant: 'fp16', depthSide: 252, maxMapsPerSecond: 5, batch: 1 },
];

export const tuningName = ({ variant, depthSide, maxMapsPerSecond, batch }: DepthSettings): string =>
  `${variant} ${depthSide} px, up to ${maxMapsPerSecond}/s, ${batch} at once`;

/** One line per test, with what tells a smooth one from a jerky one. */
export function tuningLine({ settings, window }: TuningResult): string {
  const percent = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`;
  return [
    `${tuningName(settings)}: ${window.refreshHz.toFixed(1)} Hz`,
    `${percent(window.missedRefreshRatio)} refreshes missed`,
    `${percent(window.droppedVideoRatio)} video dropped`,
    `worst frame ${window.worstFrameMs.toFixed(0)} ms`,
    `${window.depthMapsPerSecond.toFixed(1)} maps/s of ${window.inferenceMs.toFixed(0)} ms`,
  ].join(', ');
}
