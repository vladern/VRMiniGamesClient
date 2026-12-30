import type { BenchReport, BenchWindow } from '../../../domain/bench.types';
import { mean } from '../../../domain/mean';

/** The report as plain text, short enough to paste in a message. */
export function reportText({ seconds, settings, device, checks, windows, tuning }: BenchReport): string {
  const average = (key: Exclude<keyof BenchWindow, 'batteryPercent' | 'aheadSeconds'>): string => mean(windows.map((window) => window[key])).toFixed(1);
  const times = {
    ...(windows.some(({ aheadSeconds }) => aheadSeconds !== undefined) && {
      mapsPerSecond: average('depthMapsPerSecond'),
      ahead: windows.map(({ aheadSeconds }) => aheadSeconds?.toFixed(0) ?? 'end').join(' '),
    }),
    videoFps: average('videoFps'),
    worstFrameMs: Math.max(0, ...windows.map((window) => window.worstFrameMs)).toFixed(1),
    mapMs: average('inferenceMs'),
    mapP95Ms: average('inferenceP95Ms'),
    mapDelayMs: average('depthLatencyMs'),
    battery: windows.map((window) => window.batteryPercent).join(' '),
  };
  // Reports saved before the comparison existed have none.
  const compared = tuning ?? [];
  const facts = { ...settings, ...device, ...times };
  return [
    `Volt Cinema test: ${(seconds / 60).toFixed(1)} minutes`,
    ...compared,
    ...checks.map((check) => `${check.passed ? 'OK' : 'FAIL'} ${check.name}: ${check.value} (goal ${check.target})`),
    ...Object.entries(facts).map(([name, value]) => `${name}: ${value}`),
  ].join('\n');
}
