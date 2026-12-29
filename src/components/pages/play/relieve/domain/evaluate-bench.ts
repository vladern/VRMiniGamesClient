import type { BenchCheck, BenchWindow } from './bench.types';
import { mean } from './mean';
import { TARGETS } from './targets';

const FIVE_MINUTES = 300;
const percent = (ratio: number): string => `${(ratio * 100).toFixed(2)}%`;

/** Judges a session against the specification. */
export function evaluateBench(windows: readonly BenchWindow[]): BenchCheck[] {
  if (windows.length === 0) return [];
  const average = (key: Exclude<keyof BenchWindow, 'batteryPercent' | 'aheadSeconds'>): number => mean(windows.map((window) => window[key]));
  const seconds = windows[windows.length - 1].second;

  const refresh = average('refreshHz');
  const missed = average('missedRefreshRatio');
  const dropped = average('droppedVideoRatio');
  const maps = average('depthMapsPerSecond');
  const offset = average('audioVideoOffsetMs');
  // Working ahead there is no pace to keep, only depth that has to be there on time.
  const ahead = windows.map((window) => window.aheadSeconds ?? Infinity);
  const lowest = Math.min(...ahead);
  const isAhead = windows.some((window) => window.aheadSeconds !== undefined);
  const depthCheck: BenchCheck = isAhead
    ? { name: 'Depth ready ahead, at the lowest', value: Number.isFinite(lowest) ? `${lowest.toFixed(1)} s` : 'the whole film', target: `≥ ${TARGETS.minAheadSeconds} s`, passed: lowest >= TARGETS.minAheadSeconds }
    : { name: 'Depth maps', value: `${maps.toFixed(1)} per second`, target: `≥ ${TARGETS.minDepthMapsPerSecond}`, passed: maps >= TARGETS.minDepthMapsPerSecond };
  const checks: BenchCheck[] = [
    { name: 'Average refresh rate', value: `${refresh.toFixed(1)} Hz`, target: `${TARGETS.refreshHz} Hz`, passed: refresh >= TARGETS.refreshHz - 1 },
    { name: 'Missed refreshes', value: percent(missed), target: `< ${percent(TARGETS.maxMissedRefreshRatio)}`, passed: missed < TARGETS.maxMissedRefreshRatio },
    { name: 'Dropped video frames', value: percent(dropped), target: `< ${percent(TARGETS.maxDroppedVideoRatio)}`, passed: dropped < TARGETS.maxDroppedVideoRatio },
    depthCheck,
    { name: 'Audio offset (estimated)', value: `${offset.toFixed(0)} ms`, target: `< ${TARGETS.maxAudioVideoOffsetMs} ms`, passed: offset < TARGETS.maxAudioVideoOffsetMs },
  ];

  if (seconds >= FIVE_MINUTES * 2 && !isAhead) {
    const speed = (window: BenchWindow): number => window.depthMapsPerSecond;
    const start = mean(windows.filter((window) => window.second <= FIVE_MINUTES).map(speed));
    const end = mean(windows.filter((window) => window.second > seconds - FIVE_MINUTES).map(speed));
    const drop = start > 0 ? Math.max(0, 1 - end / start) : 0;
    checks.push({ name: 'Slowdown from heat (start to end)', value: percent(drop), target: `< ${percent(TARGETS.maxSustainedDropRatio)}`, passed: drop < TARGETS.maxSustainedDropRatio });
  }
  return checks;
}
