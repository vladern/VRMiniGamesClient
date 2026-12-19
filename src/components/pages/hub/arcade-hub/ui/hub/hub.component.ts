import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { OverviewSynchronizer } from '../../../../../../shared/application/overview/overview-synchronizer';
import { RoomCloser } from '../../../../../../shared/application/rooms/room-closer';
import { RoomCreator } from '../../../../../../shared/application/rooms/room-creator';
import { RoomJoiner } from '../../../../../../shared/application/rooms/room-joiner';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { GUEST_HANDLE } from '../../../../../../shared/domain/player/player';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import {
  BOARD_SIZE,
  filterGamesByDevice,
  findMeta,
  playTarget,
  roomErrorMessage,
  roomGameFor,
  roomTarget,
} from '../../domain/hub-rules';
import { FeaturedHeroComponent } from '../featured-hero/featured-hero.component';
import { FriendsPanelComponent } from '../friends-panel/friends-panel.component';
import { GameCardComponent } from '../game-card/game-card.component';
import { PlaySheetComponent } from '../play-sheet/play-sheet.component';
import { TopPlayersComponent } from '../top-players/top-players.component';
import type { DeviceFilter, PlayModeId } from '../../domain/hub-catalog.types';
import type { PlayTarget } from '../../domain/hub-rules.types';
import type { MatchRoom } from '../../../../../../shared/domain/room/room.types';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';

@Component({
  selector: 'vrmg-hub',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, FeaturedHeroComponent, FriendsPanelComponent, GameCardComponent, PlaySheetComponent, TopPlayersComponent],
  templateUrl: './hub.component.html',
  styleUrl: './hub.component.scss',
})
export class HubComponent implements OnInit, OnDestroy {
  protected readonly state = inject(ArcadeState);
  protected readonly roomCloser = inject(RoomCloser);
  private readonly overviewSynchronizer = inject(OverviewSynchronizer);
  private readonly leaderboardFinder = inject(LeaderboardFinder);
  private readonly roomCreator = inject(RoomCreator);
  private readonly roomJoiner = inject(RoomJoiner);
  private readonly router = inject(Router);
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
  readonly boardLoading = signal(false);
  readonly creatingRoom = signal(false);
  readonly roomError = signal<string | null>(null);

  readonly activeHandle = computed(() => this.state.playerName().trim() || GUEST_HANDLE);
  readonly games = computed(() => filterGamesByDevice(this.state.games(), 'all'));
  readonly library = computed(() => filterGamesByDevice(this.state.games(), this.filter()));
  readonly sheetGame = computed(() => this.games().find((g) => g.id === this.sheetGameId()));
  readonly roomGameId = computed(() => roomGameFor(this.pickedId()));
  readonly roomGameTitle = computed(() => this.games().find((g) => g.id === this.roomGameId())?.title ?? 'Cyber Volley');

  async ngOnInit(): Promise<void> {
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
      await this.go(playTarget(gameId, mode));
    }
  }

  async createRoom(gameId: string): Promise<void> {
    if (this.creatingRoom()) return;
    this.creatingRoom.set(true);
    this.roomError.set(null);
    try {
      const room = await this.roomCreator.run(gameId);
      if (!this.destroyed) await this.go(roomTarget(room, 'host'));
    } finally {
      this.creatingRoom.set(false);
    }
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
    await this.go(roomTarget(joined, 'guest'));
  }

  private async go(target: PlayTarget): Promise<void> {
    await this.router.navigate([target.path], { queryParams: target.queryParams });
  }
}
