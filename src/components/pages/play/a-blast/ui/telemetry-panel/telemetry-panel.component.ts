import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';
import { accuracy } from '../../domain/ablast-report';
import type { AblastState } from '../../domain/ablast.types';

/** Numbers of the current run and the best scores. */
@Component({
  selector: 'vrmg-telemetry-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './telemetry-panel.component.html',
  styleUrl: './telemetry-panel.component.scss',
  host: { class: 'card', role: 'complementary' },
})
export class TelemetryPanelComponent {
  readonly state = input.required<AblastState>();
  readonly scores = input.required<ScoreEntry[]>();

  protected readonly accuracy = computed(() => accuracy(this.state()));
}
