import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { GameLeaderboard } from '../game-leaderboard';

/** Saves the run that just ended, once. */
@Component({
  selector: 'vrmg-submit-score-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './submit-score-button.component.html',
  styleUrl: './submit-score-button.component.scss',
})
export class SubmitScoreButtonComponent {
  readonly board = input.required<GameLeaderboard>();
  readonly score = input.required<number>();
  readonly label = input('Submit to Leaderboard');
  readonly submitScore = output<void>();
}
