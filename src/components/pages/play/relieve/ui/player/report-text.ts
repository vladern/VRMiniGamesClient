import type { BenchReport, BenchWindow } from '../../domain/bench.types';
import { mean } from '../../domain/mean';

/** The report as plain text, short enough to paste in a message. */
export function reportText({ engine, seconds, settings, device, checks, windows }: BenchReport): string {
  const average = (key: Exclude<keyof BenchWindow, 'batteryPercent'>): string => mean(windows.map((window) => window[key])).toFixed(1);
  const times = {
    videoFps: average('videoFps'),
    worstFrameMs: Math.max(0, ...windows.map((window) => window.worstFrameMs)).toFixed(1),
    ...(engine === 'own' && { mapMs: average('inferenceMs'), mapP95Ms: average('inferenceP95Ms'), mapDelayMs: average('depthLatencyMs') }),
    battery: windows.map((window) => window.batteryPercent).join(' '),
  };
  const facts = { ...settings, ...device, ...times };
  return [
    `Relieve test: ${engine}, ${(seconds / 60).toFixed(1)} minutes`,
    ...checks.map((check) => `${check.passed ? 'OK' : 'FAIL'} ${check.name}: ${check.value} (goal ${check.target})`),
    ...Object.entries(facts).map(([name, value]) => `${name}: ${value}`),
  ].join('\n');
}
