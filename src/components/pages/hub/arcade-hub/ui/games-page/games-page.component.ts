import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';
import { filterGamesByDevice, findMeta } from '../../domain/hub-rules';
import { GameCardComponent } from '../game-card/game-card.component';
import { GameLauncher } from '../game-launcher/game-launcher';
import { PlaySheetComponent } from '../play-sheet/play-sheet.component';
import type { DeviceFilter } from '../../domain/hub-catalog.types';

/** Every game, with a filter by device. */
@Component({
  selector: 'vrmg-games-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, GameCardComponent, PlaySheetComponent],
  templateUrl: './games-page.component.html',
  styleUrl: './games-page.component.scss',
  providers: [GameLauncher],
})
export class GamesPageComponent {
  private readonly state = inject(ArcadeState);

  protected readonly filters = [
    { id: 'all', label: 'All', icon: null },
    { id: 'vr', label: 'VR', icon: 'vr' },
    { id: 'mobile', label: 'Mobile', icon: 'phone' },
  ] as const satisfies readonly { id: DeviceFilter; label: string; icon: 'vr' | 'phone' | null }[];
  protected readonly filter = signal<DeviceFilter>('all');
  protected readonly games = computed(() => filterGamesByDevice(this.state.games(), this.filter()));
  protected readonly sheetGameId = signal<string | null>(null);
  protected readonly sheetGame = computed(() => this.games().find((game) => game.id === this.sheetGameId()));

  constructor() {
    inject(PageMeta).set({
      title: 'Free browser games for VR, PC and mobile · VR MiniGames',
      description:
        'All the games in the arcade: a neon block puzzle, paddle duels, a wave shooter and a bullet hell. Free, with nothing to install.',
      path: '/games',
      image: '/og-image.jpg',
    });
  }

  /** `games()` only holds games with a catalog entry, so the lookup always succeeds. */
  protected metaOf(gameId: string) {
    return findMeta(gameId)!;
  }
}
