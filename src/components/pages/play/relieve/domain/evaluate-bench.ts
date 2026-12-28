import type { BenchCheck, BenchWindow, Engine } from './bench.types';
import { mean } from './mean';
import { TARGETS } from './targets';

const FIVE_MINUTES = 300;
const percent = (ratio: number): string => `${(ratio * 100).toFixed(2)}%`;

/**
 * Judges a session against the specification. Goals of the own engine don't apply to the browser's,
 * which only counts if it accepted the option that turns 2D into 3D.
 */
export function evaluateBench(windows: readonly BenchWindow[], engine: Engine, browserStereo = false): BenchCheck[] {
  if (windows.length === 0) return [];
  const average = (key: Exclude<keyof BenchWindow, 'batteryPercent'>): number => mean(windows.map((window) => window[key]));
  const seconds = windows[windows.length - 1].second;

  const refresh = average('refreshHz');
  const missed = average('missedRefreshRatio');
  const dropped = average('droppedVideoRatio');
  const checks: BenchCheck[] = [
    { name: 'Average refresh rate', value: `${refresh.toFixed(1)} Hz`, target: `${TARGETS.refreshHz} Hz`, passed: refresh >= TARGETS.refreshHz - 1 },
    { name: 'Missed refreshes', value: percent(missed), target: `< ${percent(TARGETS.maxMissedRefreshRatio)}`, passed: missed < TARGETS.maxMissedRefreshRatio },
    { name: 'Dropped video frames', value: percent(dropped), target: `< ${percent(TARGETS.maxDroppedVideoRatio)}`, passed: dropped < TARGETS.maxDroppedVideoRatio },
  ];

  if (engine === 'own') {
    const maps = average('depthMapsPerSecond');
    const offset = average('audioVideoOffsetMs');
    checks.push(
      { name: 'Depth maps', value: `${maps.toFixed(1)} per second`, target: `≥ ${TARGETS.minDepthMapsPerSecond}`, passed: maps >= TARGETS.minDepthMapsPerSecond },
      { name: 'Audio offset (estimated)', value: `${offset.toFixed(0)} ms`, target: `< ${TARGETS.maxAudioVideoOffsetMs} ms`, passed: offset < TARGETS.maxAudioVideoOffsetMs },
    );
  }

  if (engine === 'browser') {
    checks.push({ name: 'Automatic 3D of the browser', value: browserStereo ? 'Accepted' : 'Not available', target: 'Accepted', passed: browserStereo });
  }

  if (seconds >= FIVE_MINUTES * 2) {
    const speed = (window: BenchWindow): number => (engine === 'own' ? window.depthMapsPerSecond : window.refreshHz);
    const start = mean(windows.filter((window) => window.second <= FIVE_MINUTES).map(speed));
    const end = mean(windows.filter((window) => window.second > seconds - FIVE_MINUTES).map(speed));
    const drop = start > 0 ? Math.max(0, 1 - end / start) : 0;
    checks.push({ name: 'Slowdown from heat (start to end)', value: percent(drop), target: `< ${percent(TARGETS.maxSustainedDropRatio)}`, passed: drop < TARGETS.maxSustainedDropRatio });
  }
  return checks;
}
