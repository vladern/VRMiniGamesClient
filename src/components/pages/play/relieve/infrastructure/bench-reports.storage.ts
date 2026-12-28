import type { BenchReport } from '../domain/bench.types';
import type { BenchReports } from '../domain/ports/bench-reports.port';

const KEY = 'relieve-last-report';

export class BenchReportsStorage implements BenchReports {
  save(report: BenchReport): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(report));
    } catch {
      // Private windows may have no storage; the report is still on screen.
    }
  }

  last(): BenchReport | null {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null') as BenchReport | null;
    } catch {
      return null;
    }
  }
}
