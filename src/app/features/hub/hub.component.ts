import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { GraphqlGateway } from '../../core/infrastructure/graphql.gateway';
import type { MatchRoom, ScoreEntry } from '../../core/domain/models';

@Component({
  selector: 'vrmg-hub',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="hub-shell">
      <section class="hero">
        <div class="hero-copy">
          <span class="pill mono">
            <span
              class="dot"
              [class.online]="gateway.serverStatus() === 'online'"
              [class.connecting]="gateway.serverStatus() === 'connecting'"
            ></span>
            GRAPHQL API:
            @if (gateway.serverStatus() === 'online') {
              LIVE CONNECTED
            } @else if (gateway.serverStatus() === 'connecting') {
              CONNECTING...
            } @else {
              LOCAL FALLBACK MODE
            }
          </span>
          <h1>VR MiniGames <span class="accent">Multiplayer</span></h1>
          <p class="subtitle">
            WebXR / <strong>A-Frame 3D</strong> + PC arcade client built with Angular 19 + Signals and a TypeScript GraphQL Yoga v5 backend.
            Play in a VR headset (WebXR) or on PC/mobile—as a guest handle or signed in to submit scores and host multiplayer rooms.
          </p>
        </div>

        <div class="card player-card">
          <span class="mono label">PLAYER PROFILE</span>
          @if (gateway.currentUser(); as user) {
            <div class="signed-in">
              <strong>{{ user.username }}</strong>
              <span class="muted">Signed in</span>
              <button type="button" class="btn btn-ghost" (click)="gateway.logout()">Sign Out</button>
            </div>
          } @else {
            <div class="guest-row">
              <input
                type="text"
                [ngModel]="gateway.playerName()"
                (ngModelChange)="gateway.playerName.set($event)"
                placeholder="Guest handle"
                class="input"
              />
              <button type="button" class="btn btn-ghost" (click)="showLogin.set(!showLogin())">
                {{ showLogin() ? 'Hide Auth' : 'Login / Register' }}
              </button>
            </div>
            @if (showLogin()) {
              <div class="login-box">
                <input type="text" [(ngModel)]="username" placeholder="Username" class="input" />
                <input type="password" [(ngModel)]="password" placeholder="Password" class="input" />
                <div class="auth-actions">
                  <button type="button" class="btn btn-primary" [disabled]="authBusy()" (click)="doLogin()">
                    Sign In
                  </button>
                  <button type="button" class="btn btn-pink" [disabled]="authBusy()" (click)="doRegister()">
                    Create User
                  </button>
                </div>
                @if (loginError()) {
                  <p class="err">{{ loginError() }}</p>
                }
              </div>
            }
          }
        </div>
      </section>

      <section class="games-grid">
        @for (game of gateway.games(); track game.id) {
          <article class="card game-card" [style.border-top-color]="game.accentColor">
            @if (game.coverImage) {
              <div class="game-cover">
                <img
                  [src]="game.coverImage"
                  [alt]="game.coverAlt ?? game.title"
                  width="1280"
                  height="720"
                  loading="eager"
                  decoding="async"
                  class="cover-img"
                />
                <div class="cover-scrim" aria-hidden="true"></div>
                @if (game.modeBadge) {
                  <span class="mono cover-chip mode-chip">{{ game.modeBadge }}</span>
                }
                <span class="mono cover-chip players-chip">{{ game.players }}</span>
              </div>
            }

            <div class="game-body">
              <div class="game-top">
                <span class="mono badge" [style.color]="game.accentColor">{{ game.category }}</span>
                @if (!game.coverImage) {
                  <span class="mono players">{{ game.players }}</span>
                }
              </div>
              <h2>{{ game.title }}</h2>
              <p class="desc">{{ game.description }}</p>

              @if (game.highlights?.length) {
                <ul class="highlights" aria-label="Game highlights">
                  @for (item of game.highlights; track item) {
                    <li class="mono highlight-chip" [style.border-color]="game.accentColor + '44'">
                      {{ item }}
                    </li>
                  }
                </ul>
              }

              <p class="controls mono">{{ game.controls }}</p>
              <div class="card-actions">
                <a
                  [routerLink]="game.slug === 'neon-tetris' ? '/play/tetris' : game.slug === 'cyber-pong' ? '/play/pong' : '/play/a-blast'"
                  class="btn play-cta"
                  [class.btn-primary]="game.slug === 'neon-tetris'"
                  [class.btn-pink]="game.slug === 'cyber-pong'"
                  [class.btn-amber]="game.slug === 'a-blast'"
                >
                  Play {{ game.title }} →
                </a>
              </div>
            </div>
          </article>
        }
      </section>

      <section class="lower-grid">
        <div class="card panel">
          <div class="panel-head">
            <h3 class="mono">LEADERBOARD</h3>
            <div class="tab-group">
              <button
                type="button"
                class="btn btn-ghost"
                [class.active-tab]="selectedGame() === 'neon-tetris'"
                (click)="loadBoard('neon-tetris')"
              >
                Neon Tetris
              </button>
              <button
                type="button"
                class="btn btn-ghost"
                [class.active-tab]="selectedGame() === 'cyber-pong'"
                (click)="loadBoard('cyber-pong')"
              >
                Cyber Pong
              </button>
              <button
                type="button"
                class="btn btn-ghost"
                [class.active-tab]="selectedGame() === 'a-blast'"
                (click)="loadBoard('a-blast')"
              >
                A-Blast
              </button>
            </div>
          </div>

          @if (boardLoading()) {
            <p class="muted">Loading scores...</p>
          } @else if (leaderboard().length === 0) {
            <p class="muted">No scores recorded yet.</p>
          } @else {
            <ol class="board-list">
              @for (row of leaderboard(); track row.id) {
                <li>
                  <span class="player">{{ row.playerName }}</span>
                  <span class="mono score">
                    {{ row.score }} pts · {{ selectedGame() === 'cyber-pong' ? 'Rally ' + row.level : selectedGame() === 'a-blast' ? 'Wave ' + row.level : 'Lvl ' + row.level }}
                  </span>
                </li>
              }
            </ol>
          }
        </div>

        <div class="card panel">
          <div class="panel-head">
            <h3 class="mono">MULTIPLAYER ROOMS</h3>
            <div class="host-controls">
              <select
                aria-label="Select game for room"
                class="room-select mono"
                [ngModel]="roomGame()"
                (ngModelChange)="roomGame.set($event)"
              >
                <option value="cyber-pong">Cyber Pong</option>
                <option value="neon-tetris">Neon Tetris</option>
              </select>
              <button type="button" class="btn btn-primary" (click)="createRoom()">+ Host Room</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="gateway.syncOverview()">Refresh</button>
            </div>
          </div>
          <div class="join-code-row">
            <input
              type="text"
              [(ngModel)]="joinCode"
              (keydown.enter)="joinByCode()"
              placeholder="Room code (e.g. ROOM-AB12)"
              class="input mono"
            />
            <button type="button" class="btn btn-pink btn-sm" (click)="joinByCode()">Join Code</button>
          </div>
          @if (roomError()) {
            <p class="err" style="margin-bottom: 0.6rem">{{ roomError() }}</p>
          }
          @if (gateway.rooms().length === 0) {
            <p class="muted">No active rooms yet. Choose a game above and click + Host Room!</p>
          } @else {
            <ul class="room-list">
              @for (room of gateway.rooms(); track room.id) {
                <li>
                  <div class="room-meta">
                    <strong class="mono">{{ room.id }}</strong>
                    <span class="muted">
                      · {{ room.gameId === 'neon-tetris' ? 'Neon Tetris' : 'Cyber Pong' }} ·
                      @if (room.status === 'PLAYING' && room.guestName) {
                        {{ room.hostName }} vs {{ room.guestName }}
                      } @else {
                        Host: {{ room.hostName }}
                      }
                    </span>
                  </div>
                  <div class="room-actions">
                    @if (room.status === 'WAITING') {
                      <button type="button" class="btn btn-pink btn-sm" (click)="joinAndLaunch(room)">
                        Join & Play →
                      </button>
                      @if (isOwnRoom(room)) {
                        <a
                          class="btn btn-ghost btn-sm"
                          [routerLink]="room.gameId === 'neon-tetris' ? '/play/tetris' : '/play/pong'"
                          [queryParams]="room.gameId === 'cyber-pong' ? { room: room.id, role: 'host', mode: '2p' } : { room: room.id, role: 'host' }"
                        >
                          Host View
                        </a>
                      }
                    } @else if (isOwnRoom(room)) {
                      <a
                        class="btn btn-primary btn-sm"
                        [routerLink]="room.gameId === 'neon-tetris' ? '/play/tetris' : '/play/pong'"
                        [queryParams]="room.gameId === 'cyber-pong' ? { room: room.id, role: 'host', mode: '2p' } : { room: room.id, role: 'host' }"
                      >
                        Enter Room →
                      </a>
                    } @else {
                      <a
                        class="btn btn-primary btn-sm"
                        [routerLink]="room.gameId === 'neon-tetris' ? '/play/tetris' : '/play/pong'"
                        [queryParams]="room.gameId === 'cyber-pong' ? { mode: '2p' } : null"
                      >
                        {{ room.gameId === 'cyber-pong' ? 'Launch 2P →' : 'Play Now →' }}
                      </a>
                    }
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      aria-label="Close room"
                      (click)="gateway.closeRoom(room.id)"
                    >
                      Close
                    </button>
                  </div>
                </li>
              }
            </ul>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .hub-shell { max-width: 1040px; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
    .hero { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1.5rem; align-items: start; margin-bottom: 2rem; }
    @media (max-width: 780px) { .hero { grid-template-columns: 1fr; } }
    .pill { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.75rem; padding: 0.35rem 0.75rem; border-radius: 999px; background: rgba(255,255,255,0.05); border: 1px solid var(--border-subtle); color: var(--text-muted); }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--neon-amber); }
    .dot.connecting { background: var(--neon-violet); box-shadow: 0 0 8px var(--neon-violet); }
    .dot.online { background: var(--neon-cyan); box-shadow: 0 0 10px var(--neon-cyan); }
    h1 { font-size: clamp(2rem, 4vw, 2.8rem); margin: 0.85rem 0 0.6rem; line-height: 1.1; }
    .accent { color: var(--neon-cyan); }
    .subtitle { color: var(--text-muted); font-size: 1rem; line-height: 1.55; margin: 0; max-width: 56ch; }
    .player-card { padding: 1.2rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .label { font-size: 0.72rem; color: var(--text-muted); letter-spacing: 0.1em; }
    .guest-row { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .login-box { display: flex; flex-direction: column; gap: 0.5rem; padding-top: 0.5rem; border-top: 1px solid var(--border-subtle); }
    .auth-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .auth-actions .btn { flex: 1; }
    .join-code-row { display: flex; gap: 0.5rem; margin-bottom: 0.85rem; }
    .signed-in { display: flex; flex-direction: column; gap: 0.4rem; }
    .input { flex: 1; min-width: 140px; background: #0a0c14; border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0.55rem 0.75rem; color: var(--text-primary); font-size: 0.9rem; }
    .err { color: var(--neon-pink); font-size: 0.82rem; margin: 0; }
    .games-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.25rem; margin-bottom: 1.75rem; }
    .btn-amber { background: linear-gradient(135deg, #ff9f1c, #ff5400); color: #090b12; font-weight: 700; }
    @media (max-width: 720px) { .games-grid { grid-template-columns: 1fr; } }
    .game-card { padding: 0; border-top: 3px solid var(--neon-cyan); display: flex; flex-direction: column; overflow: hidden; }
    .game-cover { position: relative; aspect-ratio: 16 / 9; background: #070a14; overflow: hidden; border-bottom: 1px solid var(--border-subtle); }
    .cover-img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.35s ease; }
    @media (hover: hover) {
      .game-card:hover .cover-img { transform: scale(1.03); }
    }
    @media (prefers-reduced-motion: reduce) {
      .cover-img { transition: none; }
      .game-card:hover .cover-img { transform: none; }
    }
    .cover-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(9, 10, 16, 0.25) 0%, transparent 45%, rgba(12, 14, 24, 0.86) 100%); pointer-events: none; }
    .cover-chip { position: absolute; top: 0.7rem; font-size: 0.68rem; padding: 0.26rem 0.58rem; border-radius: 999px; background: rgba(7, 10, 20, 0.82); border: 1px solid rgba(255, 255, 255, 0.16); backdrop-filter: blur(8px); letter-spacing: 0.04em; }
    .mode-chip { left: 0.7rem; color: var(--neon-cyan); }
    .players-chip { right: 0.7rem; color: var(--text-primary); }
    .game-body { padding: 1.2rem 1.35rem 1.35rem; display: flex; flex-direction: column; gap: 0.65rem; flex: 1; }
    .game-top { display: flex; justify-content: space-between; font-size: 0.75rem; gap: 0.5rem; }
    .players { color: var(--text-muted); }
    .game-card h2 { margin: 0; font-size: 1.45rem; text-wrap: balance; }
    .desc { color: var(--text-muted); margin: 0; line-height: 1.55; font-size: 0.92rem; text-wrap: pretty; }
    .highlights { list-style: none; margin: 0.15rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .highlight-chip { font-size: 0.7rem; color: var(--text-primary); background: rgba(255, 255, 255, 0.04); border: 1px solid var(--border-subtle); border-radius: 6px; padding: 0.22rem 0.5rem; }
    .controls { font-size: 0.78rem; color: var(--text-muted); background: rgba(255, 255, 255, 0.03); padding: 0.55rem 0.75rem; border-radius: 8px; margin: 0.15rem 0 0; }
    .card-actions { margin-top: auto; padding-top: 0.4rem; }
    .play-cta { width: 100%; min-height: 44px; }
    .lower-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; }
    @media (max-width: 780px) { .lower-grid { grid-template-columns: 1fr; } }
    .panel { padding: 1.25rem; }
    .panel-head { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .panel-head h3 { margin: 0; font-size: 0.9rem; letter-spacing: 0.08em; }
    .tab-group, .host-controls { display: flex; gap: 0.45rem; align-items: center; flex-wrap: wrap; }
    .room-select { background: #0a0c14; color: var(--text-primary); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0.5rem 0.65rem; font-size: 0.8rem; }
    .active-tab { border-color: var(--neon-cyan); color: var(--neon-cyan); }
    .board-list { margin: 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.55rem; }
    .board-list li { display: flex; justify-content: space-between; font-size: 0.92rem; gap: 0.5rem; }
    .score { color: var(--neon-cyan); }
    .room-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
    .room-list li { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.65rem 0.8rem; background: rgba(255,255,255,0.03); border-radius: 10px; font-size: 0.85rem; flex-wrap: wrap; }
    .room-actions { display: flex; gap: 0.4rem; align-items: center; }
    .btn-sm { padding: 0.4rem 0.75rem; font-size: 0.78rem; }
    .muted { color: var(--text-muted); font-size: 0.85rem; }
  `],
})
export class HubComponent implements OnInit, OnDestroy {
  readonly gateway = inject(GraphqlGateway);
  private readonly router = inject(Router);
  private boardReqSeq = 0;
  private roomPollTimer: ReturnType<typeof setInterval> | null = null;

  readonly selectedGame = signal('neon-tetris');
  readonly roomGame = signal<'cyber-pong' | 'neon-tetris'>('cyber-pong');
  readonly leaderboard = signal<ScoreEntry[]>([]);
  readonly boardLoading = signal(false);
  readonly showLogin = signal(true);
  readonly authBusy = signal(false);
  readonly loginError = signal<string | null>(null);
  readonly roomError = signal<string | null>(null);
  readonly activeHandle = computed(() => this.gateway.playerName().trim() || 'GuestPlayer');

  username = '';
  password = '';
  joinCode = '';

  async ngOnInit(): Promise<void> {
    await Promise.all([this.gateway.syncOverview(), this.loadBoard('neon-tetris')]);
    this.roomPollTimer = setInterval(() => {
      void this.gateway.syncOverview();
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.roomPollTimer) {
      clearInterval(this.roomPollTimer);
      this.roomPollTimer = null;
    }
  }

  async loadBoard(gameId: string): Promise<void> {
    const seq = ++this.boardReqSeq;
    this.selectedGame.set(gameId);
    this.boardLoading.set(true);
    this.leaderboard.set([]);
    try {
      const rows = await this.gateway.getLeaderboard(gameId, 6);
      if (seq === this.boardReqSeq) {
        this.leaderboard.set(rows);
      }
    } finally {
      if (seq === this.boardReqSeq) {
        this.boardLoading.set(false);
      }
    }
  }

  isOwnRoom(room: MatchRoom): boolean {
    return room.hostName === this.activeHandle();
  }

  async doLogin(): Promise<void> {
    this.authBusy.set(true);
    try {
      const err = await this.gateway.login(this.username, this.password);
      this.loginError.set(err);
    } finally {
      this.authBusy.set(false);
    }
  }

  async doRegister(): Promise<void> {
    this.authBusy.set(true);
    try {
      const err = await this.gateway.register(this.username, this.password);
      this.loginError.set(err);
    } finally {
      this.authBusy.set(false);
    }
  }

  async createRoom(): Promise<void> {
    this.roomError.set(null);
    const room = await this.gateway.createRoom(this.roomGame());
    if (room.gameId === 'neon-tetris') {
      await this.router.navigate(['/play/tetris'], { queryParams: { room: room.id, role: 'host' } });
    } else {
      await this.router.navigate(['/play/pong'], { queryParams: { room: room.id, role: 'host', mode: '2p' } });
    }
  }

  async joinByCode(): Promise<void> {
    const code = this.joinCode.trim().toUpperCase();
    if (!code) {
      this.roomError.set('Enter a room code.');
      return;
    }
    this.roomError.set(null);
    const joined = await this.gateway.joinRoom(code);
    if (!joined) {
      this.roomError.set(this.gateway.lastRoomError() || `Room ${code} not found or full.`);
      return;
    }
    if (joined.gameId === 'neon-tetris') {
      await this.router.navigate(['/play/tetris'], { queryParams: { room: joined.id, role: 'guest' } });
    } else {
      await this.router.navigate(['/play/pong'], { queryParams: { room: joined.id, role: 'guest', mode: '2p' } });
    }
  }

  async joinAndLaunch(room: MatchRoom): Promise<void> {
    this.roomError.set(null);
    const joined = await this.gateway.joinRoom(room.id);
    if (!joined) {
      this.roomError.set(this.gateway.lastRoomError() || `Could not join ${room.id}.`);
      return;
    }
    if (joined.gameId === 'neon-tetris') {
      await this.router.navigate(['/play/tetris'], { queryParams: { room: joined.id, role: 'guest' } });
    } else {
      await this.router.navigate(['/play/pong'], { queryParams: { room: joined.id, role: 'guest', mode: '2p' } });
    }
  }
}
