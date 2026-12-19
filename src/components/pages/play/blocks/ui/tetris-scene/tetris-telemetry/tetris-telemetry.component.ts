import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { TetrisStats } from '../../tetris-stats';
import { TELEMETRY_BARS } from '../../scene/tetris-scene.constants';

/** Score panel shown on the left when playing alone. */
@Component({
  selector: 'a-entity[vrmgTetrisTelemetry]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-telemetry.component.html',
})
export class TetrisTelemetryComponent {
  readonly stats = input.required<TetrisStats>();
  protected readonly reducedMotion = prefersReducedMotion();
  protected readonly telemetryBars = TELEMETRY_BARS;
}
