import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DEFAULT_GAMES } from '../../../../../../shared/domain/game/game-catalog';
import { filterGamesByDevice, findMeta } from '../../domain/hub-rules';
import { GameSignComponent } from '../game-sign/game-sign.component';

/** Row with the cover of every game. Each one opens the page of its game. */
@Component({
  selector: 'vrmg-game-tiles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, GameSignComponent],
  templateUrl: './game-tiles.component.html',
  styleUrl: './game-tiles.component.scss',
})
export class GameTilesComponent {
  /** ID of the game whose page is open, if any. */
  readonly currentId = input<string | null>(null);
  protected readonly games = filterGamesByDevice(DEFAULT_GAMES, 'all').map((game) => ({ game, meta: findMeta(game.id)! }));
}
