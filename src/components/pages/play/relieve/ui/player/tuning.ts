import type { DepthSettings, TuningResult } from './tuning.types';

/** So few that the AI only works on the first frame, to know how the cinema goes without it. */
const ALMOST_NONE = 0.0001;

/** From no AI at all to all it can do, changing one thing at a time. */
export const TUNING_STEPS: readonly DepthSettings[] = [
  { variant: 'fp16', depthSide: 252, maxMapsPerSecond: ALMOST_NONE },
  { variant: 'fp16', depthSide: 252, maxMapsPerSecond: 15 },
  { variant: 'fp16', depthSide: 252, maxMapsPerSecond: 6 },
  { variant: 'fp16', depthSide: 224, maxMapsPerSecond: 8 },
  { variant: 'fp16', depthSide: 196, maxMapsPerSecond: 15 },
  { variant: 'fp16', depthSide: 196, maxMapsPerSecond: 8 },
  { variant: 'q4f16', depthSide: 252, maxMapsPerSecond: 15 },
];

export const tuningName = ({ variant, depthSide, maxMapsPerSecond }: DepthSettings): string =>
  maxMapsPerSecond < 1 ? 'no AI' : `${variant} ${depthSide} px, up to ${maxMapsPerSecond}/s`;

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
