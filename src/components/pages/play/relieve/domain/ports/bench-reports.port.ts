import type { BenchReport } from '../bench.types';

/** Keeps the last report on the device. It holds figures only, never images. */
export interface BenchReports {
  save(report: BenchReport): void;
  last(): BenchReport | null;
}
