import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatchSession } from '../../../../../../../shared/application/match/match-session';
import type { PongMode } from '../../../domain/pong.types';
import type { VolleyStats } from '../../volley-stats';

/** Giant blocky scoreboard over the far stands. */
@Component({
  selector: 'a-entity[vrmgVolleyScoreboard]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-scoreboard.component.html',
})
export class VolleyScoreboardComponent {
  readonly stats = input.required<VolleyStats>();
  readonly mode = input.required<PongMode>();
  protected readonly mp = inject(MatchSession);
}
