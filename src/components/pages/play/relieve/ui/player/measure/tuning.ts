import type { Trial, TuningResult } from './tuning.types';

/** How the film is always watched. */
export const AS_WATCHED: Trial = { name: 'as you watch it', hasAi: true, follows: true };

/**
 * The film as it is watched, and then without each of the two things that keep the graphics chip busy.
 * Those without AI go last, as they live on the depth that is ready.
 */
export const TUNING_STEPS: readonly Trial[] = [
  AS_WATCHED,
  { name: 'without following movement', hasAi: true, follows: false },
  { name: 'without the AI', hasAi: false, follows: true },
  { name: 'without either', hasAi: false, follows: false },
];

/** One line per test, with what tells a smooth one from a jerky one. */
export function tuningLine({ trial, window }: TuningResult): string {
  const percent = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`;
  return [
    `${trial.name}: ${window.refreshHz.toFixed(1)} Hz`,
    `${percent(window.missedRefreshRatio)} refreshes missed`,
    `${percent(window.droppedVideoRatio)} video dropped`,
    `worst frame ${window.worstFrameMs.toFixed(0)} ms`,
    `${window.depthMapsPerSecond.toFixed(1)} maps/s of ${window.inferenceMs.toFixed(0)} ms`,
  ].join(', ');
}
