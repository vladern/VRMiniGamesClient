import { expect, it } from 'vitest';
import type { BenchReport, BenchWindow } from '../../../domain/bench.types';
import { reportText } from './report-text';
import { TUNING_STEPS, tuningLine } from './tuning';

const window: BenchWindow = {
  second: 10, refreshHz: 71.9, missedRefreshRatio: 0.004, worstFrameMs: 28, videoFps: 24, droppedVideoRatio: 0, depthMapsPerSecond: 6,
  inferenceMs: 97.2, inferenceP95Ms: 101, depthLatencyMs: 104, audioVideoOffsetMs: 3, batteryPercent: 80,
};
const report: BenchReport = {
  id: 'x', startedAt: '', finished: false, seconds: 10, settings: {}, device: {}, tuning: [], windows: [window], checks: [], passed: true,
};

it('puts the comparison first, one line per test', () => {
  const lines = [TUNING_STEPS[0], TUNING_STEPS[2]].map((settings) => tuningLine({ settings, window }));
  expect(lines[0]).toContain('fp16 196 px, up to 5/s, 16 at once: 71.9 Hz, 0.4% refreshes missed');
  expect(lines[1]).toContain('1 at once');
  expect(lines[1]).toContain('6.0 maps/s of 97 ms');
  expect(reportText({ ...report, tuning: lines }).split('\n').slice(1, 3)).toEqual(lines);
});

it('reads reports saved before the comparison existed', () => {
  const { tuning: _, ...old } = report;
  expect(reportText(old as BenchReport)).toContain('Relieve test: 0.2 minutes');
});
