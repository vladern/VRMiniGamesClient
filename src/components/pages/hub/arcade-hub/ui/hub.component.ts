import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { MatchRoom } from '../../../../../shared/domain/room/room';
import type { ScoreEntry } from '../../../../../shared/domain/score/score';
import { ArcadeState } from '../../../../../shared/application/arcade-state';
import { OverviewSynchronizer } from '../../../../../shared/application/overview/overview-synchronizer';
import { RoomCloser } from '../../../../../shared/application/rooms/room-closer';
import { RoomCreator } from '../../../../../shared/application/rooms/room-creator';
import { RoomJoiner } from '../../../../../shared/application/rooms/room-joiner';
import { LeaderboardFinder } from '../../../../../shared/application/scores/leaderboard-finder';
import { GUEST_HANDLE } from '../../../../../shared/domain/player/player';
import { IconComponent } from '../../../../shared/icon/icon.component';
import type { DeviceFilter, PlayModeId } from '../domain/hub-catalog';
import {
  BOARD_SIZE,
  type PlayTarget,
  filterGamesByDevice,
  findMeta,
  playTarget,
  roomErrorMessage,
  roomGameFor,
  roomTarget,
} from '../domain/hub-rules';
import { FeaturedHeroComponent } from './featured-hero.component';
import { FriendsPanelComponent } from './friends-panel.component';
import { GameCardComponent } from './game-card.component';
import { PlaySheetComponent } from './play-sheet.component';
import { TopPlayersComponent } from './top-players.component';

@Component({
  selector: 'vrmg-hub',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, FeaturedHeroComponent, FriendsPanelComponent, GameCardComponent, PlaySheetComponent, TopPlayersComponent],
  template: `
    <div class="vm-root hub">
      @if (state.serverStatus() === 'offline') {
        <div class="vm-banner" role="status">
          <span class="vm-banner__dot"></span>
          You're offline. Games still work; scores are saved on this device for now.
        </div>
      }

      <vrmg-featured-hero
        [games]="games()"
        [activeId]="featuredId()"
        [busy]="creatingRoom()"
        [suspended]="sheetGameId() !== null || creatingRoom()"
        (play)="sheetGameId.set($event)"
        (challenge)="createRoom($event)"
        (pick)="pickFeatured($event)"
        (advance)="featuredId.set($event)"
      />

      <section id="games" class="library">
        <div class="section-head">
          <div>
            <span class="vm-label">Pick a game</span>
            <h2>All games</h2>
          </div>
          <div class="vm-seg" role="radiogroup" aria-label="Filter by device">
            @for (option of filters; track option.id) {
              <label>
                <input type="radio" name="device" [checked]="filter() === option.id" (change)="filter.set(option.id)" />
                @if (option.icon; as icon) { <vrmg-icon [name]="icon" /> }
                {{ option.label }}
              </label>
            }
          </div>
        </div>
        <div class="cards">
          @for (game of library(); track game.id) {
            <vrmg-game-card [game]="game" [meta]="metaOf(game.id)" (play)="sheetGameId.set(game.id)" />
          }
        </div>
      </section>

      <div class="panels">
        <section id="friends" class="panel">
          <vrmg-friends-panel
            [games]="games()"
            [rooms]="state.rooms()"
            [handle]="activeHandle()"
            [roomGameTitle]="roomGameTitle()"
            [busy]="creatingRoom()"
            [error]="roomError()"
            (create)="createRoom(roomGameId())"
            (join)="joinByCode($event)"
            (joinRoom)="joinAndLaunch($event)"
            (closeRoom)="roomCloser.run($event)"
          />
        </section>
        <section id="rankings" class="panel">
          <vrmg-top-players
            [rows]="leaderboard()"
            [meta]="metaOf(boardGameId())"
            [handle]="activeHandle()"
            [loading]="boardLoading()"
            (gameChange)="loadBoard($event)"
            (play)="sheetGameId.set(boardGameId())"
          />
        </section>
      </div>
    </div>

    <footer class="vm-root">
      <div class="footer-inner">
        <span>Works in Meta Quest's browser, on PC and on phones.</span>
        <a class="first" href="https://github.com/vladern/VRMiniGamesClient#readme" target="_blank" rel="noopener noreferrer">About this project</a>
        <a href="https://github.com/vladern/VRMiniGamesClient" target="_blank" rel="noopener noreferrer">Source code</a>
      </div>
    </footer>

    @if (sheetGame(); as game) {
      <vrmg-play-sheet
        [game]="game"
        [meta]="metaOf(game.id)"
        [busy]="creatingRoom()"
        (closed)="sheetGameId.set(null)"
        (start)="startGame(game.id, $event)"
      />
    }
  `,
  styles: [`
    .hub { max-width: 1200px; margin: 0 auto; padding: 32px 24px 64px; display: flex; flex-direction: column; gap: 48px; }
    h2 { margin: 6px 0 0; font: 700 32px/36px var(--font-display); }
    .library { display: flex; flex-direction: column; gap: 24px; }
    .section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px; }
    .panels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
    .panel { background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); padding: 24px; }
    footer { border-top: 1px solid var(--border-subtle); }
    .footer-inner { max-width: 1200px; margin: 0 auto; padding: 8px 24px; display: flex; align-items: center; gap: 0 24px; flex-wrap: wrap; color: var(--text-muted); font-size: 14px; }
    footer a { display: inline-flex; align-items: center; min-height: 44px; color: var(--neon-cyan); }
    footer a:hover { color: var(--text-primary); }
    footer .first { margin-left: auto; }
    @media (max-width: 900px) { .panels { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 680px) {
      .hub { padding: 16px 16px 40px; gap: 32px; }
      h2 { font-size: 24px; line-height: 28px; }
      .library, .cards { gap: 12px; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .panel { padding: 16px; }
      .footer-inner { padding: 8px 16px; justify-content: center; text-align: center; }
      footer .first { margin-left: 0; }
    }
  `],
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
