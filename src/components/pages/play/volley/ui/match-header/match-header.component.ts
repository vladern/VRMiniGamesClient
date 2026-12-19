import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatchSession } from '../../../../../../shared/application/match/match-session';
import { WIN_SCORE } from '../../domain/pong.constants';
import type { PongMode } from '../../domain/pong.types';
import type { VolleyStats } from '../volley-stats';

/** Scores of both sides and what is happening, over the game screen. */
@Component({
  selector: 'vrmg-match-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './match-header.component.html',
  styleUrl: './match-header.component.scss',
  host: { class: 'card' },
})
export class MatchHeaderComponent {
  readonly stats = input.required<VolleyStats>();
  readonly mode = input.required<PongMode>();
  readonly view = input.required<'vr' | '2d'>();

  protected readonly mp = inject(MatchSession);
  protected readonly winScore = WIN_SCORE;
}
