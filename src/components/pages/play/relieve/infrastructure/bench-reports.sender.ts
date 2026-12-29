import type { BenchReport } from '../domain/bench.types';
import type { BenchReports } from '../domain/ports/bench-reports.port';

/** Of the local game server, under the only path that the dev server passes on. */
const URL = '/graphql/relieve-report';

/** Sends each report to the computer of who develops this too, so that nobody has to copy it by hand in a headset. */
export class BenchReportsSender implements BenchReports {
  constructor(private readonly kept: BenchReports) {}

  save(report: BenchReport): void {
    this.kept.save(report);
    // Without a server to take it, the report is still on the device.
    void fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report), keepalive: true }).catch(() => undefined);
  }

  last(): BenchReport | null {
    return this.kept.last();
  }
}
