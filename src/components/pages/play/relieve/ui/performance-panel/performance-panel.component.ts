import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import type { BenchReport } from '../../domain/bench.types';
import { reportText } from '../player/measure/report-text';
import { BENCH_REPORTS } from '../tokens';

/** The figures of the last session in the headset, to see if it keeps up. */
@Component({
  selector: 'vrmg-relieve-performance',
  templateUrl: './performance-panel.component.html',
  styleUrl: './performance-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformancePanelComponent {
  private readonly reports = inject(BENCH_REPORTS);
  protected readonly report = signal(this.last());
  protected readonly copied = signal(false);

  protected async copy(report: BenchReport): Promise<void> {
    await navigator.clipboard.writeText(reportText(report)).then(() => this.copied.set(true), () => undefined);
  }

  /** Reports saved before the comparison existed have no `tuning`. */
  private last(): BenchReport | null {
    const report = this.reports.last();
    return report && { ...report, tuning: report.tuning ?? [] };
  }
}
