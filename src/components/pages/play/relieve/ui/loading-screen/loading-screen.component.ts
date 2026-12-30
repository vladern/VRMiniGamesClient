import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { LoadingCard } from '../../domain/watched/loading-card.types';
import { WaitingGameComponent } from '../waiting-game/waiting-game.component';

/** What somebody who waits for the film sees over it: how far it is, what they can do, and a game for the long waits. */
@Component({
  selector: 'vrmg-relieve-loading',
  imports: [WaitingGameComponent],
  templateUrl: './loading-screen.component.html',
  styleUrl: './loading-screen.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.long]': 'hasGame()' },
})
export class LoadingScreenComponent {
  readonly card = input.required<LoadingCard>();
  /** Whether the film will start by itself. */
  readonly wantsPlay = input(false);
  readonly hasGame = input(false);
  /** The best score of the game. */
  readonly record = input(0);
  readonly played = output<void>();
  readonly started = output<void>();
  readonly beaten = output<number>();
}
