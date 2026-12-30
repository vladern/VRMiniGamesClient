import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { DEFAULT_GAMES } from '../../../../../../shared/domain/game/game-catalog';
import { GUEST_HANDLE } from '../../../../../../shared/domain/player/player';
import { formatScore } from '../../../../../../shared/domain/score/score';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { GameSignComponent } from '../game-sign/game-sign.component';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';
import { HUB_CATALOG } from '../../domain/hub-catalog';
import { BOARD_SIZE, findMetaBySlug, gameSlug } from '../../domain/hub-rules';
import { GameLauncher } from '../game-launcher/game-launcher';
import { OfflineNoticeComponent } from '../offline-notice/offline-notice.component';
import { PlaySheetComponent } from '../play-sheet/play-sheet.component';
import { TopPlayersComponent } from '../top-players/top-players.component';
import type { HubGameMeta } from '../../domain/hub-catalog.types';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';

/** Best scores of each game that keeps them. */
@Component({
  selector: 'vrmg-rankings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, GameSignComponent, OfflineNoticeComponent, PlaySheetComponent, TopPlayersComponent],
  templateUrl: './rankings-page.component.html',
  styleUrl: './rankings-page.component.scss',
  providers: [GameLauncher],
})
export class RankingsPageComponent {
  private readonly state = inject(ArcadeState);
  private readonly leaderboardFinder = inject(LeaderboardFinder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private requestSeq = 0;

  protected readonly boards = HUB_CATALOG.filter((game) => game.hasRanking);
  /** `?game=` names the board to open, so a link can lead to it. */
  protected readonly meta = signal(this.boardFor(this.route.snapshot.queryParamMap.get('game')));
  protected readonly game = computed(() => DEFAULT_GAMES.find((game) => game.id === this.meta().id)!);
  protected readonly rows = signal<ScoreEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly sheetOpen = signal(false);
  protected readonly handle = computed(() => this.state.playerName().trim() || GUEST_HANDLE);
  protected readonly formatScore = formatScore;

  constructor() {
    inject(PageMeta).set({
      title: 'Rankings and best scores · Nekovolt',
      description: 'The best scores of Cyber Blocks, Cyber Volley and Volt Akimbo. See who leads each game and play to beat them.',
      path: '/rankings',
      image: '/og-image.jpg',
    });
    // Only in the browser: scores change all the time, so they don't belong in the prerendered page.
    afterNextRender(() => void this.load());
  }

  protected pick(meta: HubGameMeta): void {
    this.meta.set(meta);
    void this.router.navigate([], { queryParams: { game: gameSlug(meta) }, replaceUrl: true, scroll: 'manual' });
    void this.load();
  }

  private async load(): Promise<void> {
    const seq = ++this.requestSeq;
    this.loading.set(true);
    this.rows.set([]);
    const rows = await this.leaderboardFinder.run(this.meta().id, BOARD_SIZE);
    if (seq !== this.requestSeq) return;
    this.rows.set(rows);
    this.loading.set(false);
  }

  private boardFor(slug: string | null): HubGameMeta {
    const meta = findMetaBySlug(slug);
    return meta?.hasRanking ? meta : this.boards[0];
  }
}
