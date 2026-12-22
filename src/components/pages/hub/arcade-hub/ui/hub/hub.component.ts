import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { OverviewSynchronizer } from '../../../../../../shared/application/overview/overview-synchronizer';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';
import { filterGamesByDevice, findMeta } from '../../domain/hub-rules';
import { FeaturedHeroComponent } from '../featured-hero/featured-hero.component';
import { GameLauncher } from '../game-launcher/game-launcher';
import { GameTilesComponent } from '../game-tiles/game-tiles.component';
import { OfflineNoticeComponent } from '../offline-notice/offline-notice.component';
import { PlaySheetComponent } from '../play-sheet/play-sheet.component';

/** Home page: a featured game and the way to every section. */
@Component({
  selector: 'vrmg-hub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FeaturedHeroComponent, GameTilesComponent, OfflineNoticeComponent, PlaySheetComponent],
  templateUrl: './hub.component.html',
  styleUrl: './hub.component.scss',
  providers: [GameLauncher],
})
export class HubComponent {
  private readonly state = inject(ArcadeState);
  protected readonly featuredId = signal('neon-tetris');
  protected readonly sheetGameId = signal<string | null>(null);
  protected readonly games = computed(() => filterGamesByDevice(this.state.games(), 'all'));
  protected readonly sheetGame = computed(() => this.games().find((game) => game.id === this.sheetGameId()));

  constructor() {
    inject(PageMeta).set({
      title: 'VR MiniGames · Neon arcade for VR, PC and mobile',
      description:
        'Arcade games you play in a VR headset, on PC or on your phone. Stack blocks, smash shots and blast drones, solo or with a friend.',
      path: '/',
      image: '/og-image.jpg',
    });
    const overview = inject(OverviewSynchronizer);
    afterNextRender(() => void overview.run());
  }

  /** `games()` only holds games with a catalog entry, so the lookup always succeeds. */
  protected metaOf(gameId: string) {
    return findMeta(gameId)!;
  }
}
