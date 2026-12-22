import { ChangeDetectionStrategy, Component, OnDestroy, afterNextRender, computed, inject, signal } from '@angular/core';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { OverviewSynchronizer } from '../../../../../../shared/application/overview/overview-synchronizer';
import { RoomCloser } from '../../../../../../shared/application/rooms/room-closer';
import { RoomJoiner } from '../../../../../../shared/application/rooms/room-joiner';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { GUEST_HANDLE } from '../../../../../../shared/domain/player/player';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';
import {
  BOARD_SIZE,
  filterGamesByDevice,
  findMeta,
  roomErrorMessage,
  roomGameFor,
  roomTarget,
} from '../../domain/hub-rules';
import { FeaturedHeroComponent } from '../featured-hero/featured-hero.component';
import { FriendsPanelComponent } from '../friends-panel/friends-panel.component';
import { GameCardComponent } from '../game-card/game-card.component';
import { GameLauncher } from '../game-launcher/game-launcher';
import { PlaySheetComponent } from '../play-sheet/play-sheet.component';
import { TopPlayersComponent } from '../top-players/top-players.component';
import type { DeviceFilter, PlayModeId } from '../../domain/hub-catalog.types';
import type { MatchRoom } from '../../../../../../shared/domain/room/room.types';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';

const HUB_META = {
  title: 'VR MiniGames · Neon arcade for VR, PC and mobile',
  description:
    'Arcade games you play in a VR headset, on PC or on your phone. Stack blocks, smash shots and blast drones, solo or with a friend.',
  path: '/',
  image: '/og-image.jpg',
};

@Component({
  selector: 'vrmg-hub',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, FeaturedHeroComponent, FriendsPanelComponent, GameCardComponent, PlaySheetComponent, TopPlayersComponent],
  templateUrl: './hub.component.html',
  styleUrl: './hub.component.scss',
  providers: [GameLauncher],
})
export class HubComponent implements OnDestroy {
  protected readonly state = inject(ArcadeState);
  protected readonly roomCloser = inject(RoomCloser);
  private readonly overviewSynchronizer = inject(OverviewSynchronizer);
  private readonly leaderboardFinder = inject(LeaderboardFinder);
  private readonly roomJoiner = inject(RoomJoiner);
  private readonly launcher = inject(GameLauncher);
  private boardReqSeq = 0;
  private destroyed = false;
  private roomPollTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly filters = [
    { id: 'all', label: 'All', icon: null },
    { id: 'vr', label: 'VR', icon: 'vr' },
    { id: 'mobile', label: 'Mobile', icon: 'phone' },
  ] as const satisfies readonly { id: DeviceFilter; label: string; icon: 'vr' | 'phone' | null }[];

  readonly featuredId = signal('neon-tetris');
  /** Last game the player chose in the hero. "Create room" follows it, not the slideshow, so it never changes under the pointer. */
  readonly pickedId = signal('neon-tetris');
  readonly filter = signal<DeviceFilter>('all');
  readonly sheetGameId = signal<string | null>(null);
  readonly boardGameId = signal('neon-tetris');
  readonly leaderboard = signal<ScoreEntry[]>([]);
  readonly boardLoading = signal(true);
  readonly creatingRoom = this.launcher.creatingRoom;
  readonly roomError = signal<string | null>(null);

  readonly activeHandle = computed(() => this.state.playerName().trim() || GUEST_HANDLE);
  readonly games = computed(() => filterGamesByDevice(this.state.games(), 'all'));
  readonly library = computed(() => filterGamesByDevice(this.state.games(), this.filter()));
  readonly sheetGame = computed(() => this.games().find((g) => g.id === this.sheetGameId()));
  readonly roomGameId = computed(() => roomGameFor(this.pickedId()));
  readonly roomGameTitle = computed(() => this.games().find((g) => g.id === this.roomGameId())?.title ?? 'Cyber Volley');

  constructor() {
    inject(PageMeta).set(HUB_META);
    // Only in the browser: rooms and scores are live data, and polling would never let the prerender finish.
    afterNextRender(() => void this.start());
  }

  private async start(): Promise<void> {
    await Promise.all([this.overviewSynchronizer.run(), this.loadBoard('neon-tetris')]);
    if (this.destroyed) return;
    this.roomPollTimer = setInterval(() => {
      void this.overviewSynchronizer.run();
    }, 5000);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.roomPollTimer) {
      clearInterval(this.roomPollTimer);
      this.roomPollTimer = null;
    }
  }

  /** `games()` only holds games with a catalog entry, so the lookup always succeeds. */
  protected metaOf(gameId: string) {
    return findMeta(gameId)!;
  }

  protected pickFeatured(gameId: string): void {
    this.featuredId.set(gameId);
    this.pickedId.set(gameId);
  }

  async loadBoard(gameId: string): Promise<void> {
    const seq = ++this.boardReqSeq;
    this.boardGameId.set(gameId);
    this.boardLoading.set(true);
    this.leaderboard.set([]);
    try {
      const rows = await this.leaderboardFinder.run(gameId, BOARD_SIZE);
      if (seq === this.boardReqSeq) {
        this.leaderboard.set(rows);
      }
    } finally {
      if (seq === this.boardReqSeq) {
        this.boardLoading.set(false);
      }
    }
  }

  async startGame(gameId: string, mode: PlayModeId): Promise<void> {
    if (mode === 'online') {
      await this.createRoom(gameId);
    } else {
      await this.launcher.start(gameId, mode);
    }
  }

  async createRoom(gameId: string): Promise<void> {
    if (this.creatingRoom()) return;
    this.roomError.set(null);
    await this.launcher.createRoom(gameId);
  }

  async joinByCode(input: string): Promise<void> {
    const code = input.trim().toUpperCase();
    if (!code) {
      this.roomError.set(roomErrorMessage(null, '', false));
      return;
    }
    await this.join(code);
  }

  async joinAndLaunch(room: MatchRoom): Promise<void> {
    await this.join(room.id);
  }

  private async join(code: string): Promise<void> {
    this.roomError.set(null);
    const joined = await this.roomJoiner.run(code);
    if (this.destroyed) return;
    if (!joined) {
      const offline = this.state.serverStatus() === 'offline';
      this.roomError.set(roomErrorMessage(this.state.lastRoomError(), code, offline));
      return;
    }
    await this.launcher.open(roomTarget(joined, 'guest'));
  }
}
