import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { runRank, runReport } from '../../domain/ablast-report';
import type { AblastState } from '../../domain/ablast.types';
import { SECTORS } from '../scene/ablast-sectors.constants';

/** Cover before the first run and the report after each one. */
@Component({
  selector: 'vrmg-run-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './run-overlay.component.html',
  styleUrl: './run-overlay.component.scss',
  host: { '[class.won]': "state().status === 'victory'" },
})
export class RunOverlayComponent {
  readonly state = input.required<AblastState>();
  readonly launch = output<void>();

  protected readonly report = computed(() => runReport(this.state()));
  protected readonly rank = computed(() => runRank(this.state()));
  protected readonly sectorName = computed(() => SECTORS[this.state().sector].name);
}
