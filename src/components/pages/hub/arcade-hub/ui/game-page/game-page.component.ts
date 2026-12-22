import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DEFAULT_GAMES } from '../../../../../../shared/domain/game/game-catalog';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';
import { GAME_PAGES } from '../../domain/game-pages';
import { filterGamesByDevice, findMeta } from '../../domain/hub-rules';
import { DeviceTagsComponent } from '../device-tags/device-tags.component';
import { GameLauncher } from '../game-launcher/game-launcher';
import { PlaySheetComponent } from '../play-sheet/play-sheet.component';

/** Presents one game: what it is, how to play it and how to start. Prerendered, so it reads well without JavaScript. */
@Component({
  selector: 'vrmg-game-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, DeviceTagsComponent, PlaySheetComponent],
  templateUrl: './game-page.component.html',
  styleUrl: './game-page.component.scss',
  providers: [GameLauncher],
})
export class GamePageComponent {
  protected readonly launcher = inject(GameLauncher);
  // Each game has its own route, so the page is created again when the game changes.
  private readonly gameId: string = inject(ActivatedRoute).snapshot.data['gameId'];
  protected readonly game = DEFAULT_GAMES.find((game) => game.id === this.gameId)!;
  protected readonly meta = findMeta(this.gameId)!;
  protected readonly copy = GAME_PAGES[this.gameId];
  protected readonly otherGames = filterGamesByDevice(DEFAULT_GAMES, 'all')
    .filter((game) => game.id !== this.gameId)
    .map((game) => ({ game, meta: findMeta(game.id)! }));
  protected readonly sheetOpen = signal(false);

  constructor() {
    inject(PageMeta).set({
      title: `${this.game.title}: ${this.copy.genre}`,
      description: this.copy.metaDescription,
      path: this.meta.pagePath,
      image: this.game.coverImage ?? '/og-image.jpg',
    });
  }
}
