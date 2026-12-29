import type { BenchReport } from '../../../domain/bench.types';
import { evaluateBench } from '../../../domain/evaluate-bench';

/** Judges what was measured. `startedAt` counts from the opening of the page and `minutes` is how long it had to last. */
export function buildReport({ settings, device, tuning, windows }: Pick<BenchReport, 'settings' | 'device' | 'tuning' | 'windows'>, startedAt: number, minutes: number, hasEnded: boolean): BenchReport {
  const checks = evaluateBench(windows);
  const started = new Date(performance.timeOrigin + startedAt).toISOString();
  const { second } = windows[windows.length - 1];
  return {
    id: started.slice(0, 19).replace(/:/g, '-'),
    startedAt: started,
    finished: hasEnded && second >= minutes * 60,
    seconds: second,
    settings,
    device,
    tuning: [...tuning],
    windows: [...windows],
    checks,
    passed: checks.every((check) => check.passed),
  };
}
