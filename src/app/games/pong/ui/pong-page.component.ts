import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GraphqlGateway } from '../../../core/infrastructure/graphql.gateway';
import type { ScoreEntry } from '../../../core/domain/models';
import {
  BALL_SIZE,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PONG_HEIGHT,
  PONG_WIDTH,
  PongEngine,
  type PongMode,
  WIN_SCORE,
} from '../domain/pong.engine';

interface AFrameEntity extends HTMLElement {
  object3D?: { position: { set(x: number, y: number, z: number): void } };
}

@Component({
  selector: 'vrmg-pong-page',
  standalone: true,
  imports: [RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <a routerLink="/" class="back-link mono">← Back to Arcade Hub</a>
          <h1>Cyber Pong <span class="vr-tag mono">VR 3D + PC</span></h1>
        </div>
        <div class="header-actions">
          <button
            class="btn"
            [class.btn-primary]="viewMode() === 'vr'"
            [class.btn-ghost]="viewMode() !== 'vr'"
            (click)="setViewMode('vr')"
          >
            VR 3D (A-Frame)
          </button>
          <button
            class="btn"
            [class.btn-primary]="viewMode() === '2d'"
            [class.btn-ghost]="viewMode() !== '2d'"
            (click)="setViewMode('2d')"
          >
            2D Classic
          </button>
          <button
            class="btn"
            [class.btn-pink]="mode() === 'ai'"
            [class.btn-ghost]="mode() !== 'ai'"
            (click)="setMode('ai')"
          >
            1P vs AI
          </button>
          <button
            class="btn"
            [class.btn-primary]="mode() === '2p'"
            [class.btn-ghost]="mode() !== '2p'"
            (click)="setMode('2p')"
          >
            2P Local
          </button>
          <button class="btn btn-ghost" (click)="togglePause()">
            {{ paused() ? 'Resume' : 'Pause' }}
          </button>
          <button class="btn btn-ghost" (click)="restart()">Reset</button>
        </div>
      </div>

      <div class="scoreboard card">
        <div class="score-side">
          <span class="mono label">PLAYER 1 (W / S)</span>
          <strong class="mono score cyan">{{ p1Score() }}</strong>
        </div>
        <div class="rally-box">
          <span class="mono label">RALLY · FIRST TO {{ winScore }}</span>
          <strong class="mono rally">{{ rally() }} (Best: {{ bestRally() }})</strong>
        </div>
        <div class="score-side right">
          <span class="mono label">{{ mode() === 'ai' ? 'ADAPTIVE AI' : 'PLAYER 2 (↑ / ↓)' }}</span>
          <strong class="mono score pink">{{ p2Score() }}</strong>
        </div>
      </div>

      <div class="court-card card">
        @if (viewMode() === 'vr') {
          <div class="vr-stage">
            <a-scene
              embedded
              renderer="antialias: true; colorManagement: true"
              vr-mode-ui="enabled: true"
              background="color: #060811"
            >
              <a-sky color="#050712"></a-sky>
              <a-light type="ambient" color="#c4ccff" intensity="0.7"></a-light>
              <a-light type="point" color="#ff2e97" intensity="1.5" position="2 4 -3"></a-light>
              <a-light type="point" color="#00f5d4" intensity="1.5" position="-2 4 -3"></a-light>

              <!-- 3D Neon Pong Arena Table -->
              <a-entity position="0 1.4 -4.2" rotation="-24 0 0">
                <!-- Court Surface -->
                <a-box width="7.4" height="4.4" depth="0.12" position="0 0 -0.14" material="color: #090d1c; opacity: 0.96"></a-box>
                <!-- Top / Bottom Walls -->
                <a-box width="7.4" height="0.09" depth="0.22" position="0 2.18 0" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.65"></a-box>
                <a-box width="7.4" height="0.09" depth="0.22" position="0 -2.18 0" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.65"></a-box>
                <!-- Center Net Line -->
                <a-box width="0.04" height="4.2" depth="0.05" position="0 0 -0.05" material="color: #ffffff; opacity: 0.18; transparent: true"></a-box>

                <!-- Dynamic 3D Paddles & Energy Ball (60fps object3D sync) -->
                <a-box #vrP1 width="0.18" height="0.88" depth="0.24" position="-3.3 0 0.08" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.75"></a-box>
                <a-box #vrP2 width="0.18" height="0.88" depth="0.24" position="3.3 0 0.08" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.75"></a-box>
                <a-sphere #vrBall radius="0.14" position="0 0 0.1" material="color: #ffffff; emissive: #ffb703; emissiveIntensity: 0.9"></a-sphere>

                <!-- Floating 3D Scoreboard -->
                <a-text [attr.value]="p1Score() + '  :  ' + p2Score()" align="center" color="#ffffff" width="8" position="0 2.75 0.1"></a-text>
                <a-text [attr.value]="'RALLY ' + rally()" align="center" color="#ffb703" width="4.2" position="0 2.38 0.1"></a-text>
              </a-entity>

              <!-- VR Camera + Controllers -->
              <a-entity position="0 1.6 0.4">
                <a-camera look-controls="enabled: true" wasd-controls="enabled: false"></a-camera>
                <a-entity laser-controls="hand: left"></a-entity>
                <a-entity laser-controls="hand: right"></a-entity>
              </a-entity>
            </a-scene>
            <p class="vr-tip mono">
              PC: W/S (P1) & ↑/↓ (P2) · Space Pause · VR Headset: Click "VR" bottom-right to enter WebXR arena
            </p>
          </div>
        } @else {
          <canvas #courtCanvas [width]="width" [height]="height" class="court-canvas"></canvas>
        }

        @if (winner()) {
          <div class="overlay">
            <div class="overlay-box card">
              <p class="eyebrow mono">MATCH COMPLETE</p>
              <h2>{{ winner() === 'P1' ? 'Player 1 Wins!' : mode() === 'ai' ? 'AI Wins!' : 'Player 2 Wins!' }}</h2>
              <p class="final-score mono">{{ p1Score() }} — {{ p2Score() }} · Best Rally {{ bestRally() }}</p>
              <div class="overlay-actions">
                <button
                  class="btn btn-pink"
                  [disabled]="submitting() || submitted()"
                  (click)="submitScore()"
                >
                  {{ submitted() ? 'Score Saved ✓' : submitting() ? 'Saving...' : 'Submit P1 Score' }}
                </button>
                <button class="btn btn-ghost" (click)="restart()">Rematch</button>
              </div>
            </div>
          </div>
        }
      </div>

      <div class="bottom-grid">
        <div class="card panel">
          <span class="mono label">TOUCH CONTROLS (P1)</span>
          <div class="touch-row">
            <button
              class="btn btn-ghost"
              (pointerdown)="input.p1Up = true"
              (pointerup)="input.p1Up = false"
              (pointerleave)="input.p1Up = false"
            >
              ▲ Move Up
            </button>
            <button
              class="btn btn-ghost"
              (pointerdown)="input.p1Down = true"
              (pointerup)="input.p1Down = false"
              (pointerleave)="input.p1Down = false"
            >
              ▼ Move Down
            </button>
          </div>
        </div>

        <div class="card panel">
          <span class="mono label">CYBER PONG LEADERBOARD</span>
          <ol class="mini-board">
            @for (entry of leaderboard(); track entry.id) {
              <li>
                <span>{{ entry.playerName }}</span>
                <strong class="mono pink">{{ entry.score }} pts (Rally {{ entry.level }})</strong>
              </li>
            }
          </ol>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .game-shell { max-width: 1020px; margin: 0 auto; padding: 1.5rem 1.25rem 3rem; }
    .game-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .back-link { font-size: 0.8rem; color: var(--neon-pink); display: inline-block; margin-bottom: 0.35rem; }
    h1 { margin: 0; font-size: 1.75rem; display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .vr-tag { font-size: 0.72rem; padding: 0.25rem 0.55rem; border-radius: 6px; background: rgba(255, 46, 151, 0.14); color: var(--neon-pink); border: 1px solid rgba(255, 46, 151, 0.35); }
    .header-actions { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .scoreboard { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0.9rem 1.25rem; margin-bottom: 1rem; gap: 1rem; }
    .score-side.right { text-align: right; }
    .rally-box { text-align: center; }
    .label { font-size: 0.72rem; color: var(--text-muted); letter-spacing: 0.08em; display: block; }
    .score { font-size: 2rem; }
    .rally { font-size: 0.95rem; color: var(--neon-amber); }
    .cyan { color: var(--neon-cyan); }
    .pink { color: var(--neon-pink); }
    .court-card { position: relative; padding: 1rem; display: flex; justify-content: center; margin-bottom: 1rem; }
    .vr-stage { width: 100%; display: flex; flex-direction: column; gap: 0.55rem; }
    a-scene { width: 100%; height: 470px; display: block; border-radius: 12px; overflow: hidden; border: 1px solid rgba(255, 46, 151, 0.3); }
    .vr-tip { margin: 0; font-size: 0.76rem; color: var(--text-muted); text-align: center; }
    .court-canvas { width: 100%; max-width: 720px; height: auto; background: #060811; border-radius: 10px; border: 1px solid rgba(255, 46, 151, 0.3); box-shadow: 0 0 32px rgba(255, 46, 151, 0.1); }
    .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 17, 0.84); border-radius: var(--radius-lg); padding: 1rem; z-index: 10; }
    .overlay-box { text-align: center; padding: 1.5rem; max-width: 320px; width: 100%; }
    .eyebrow { font-size: 0.72rem; color: var(--neon-cyan); letter-spacing: 0.12em; margin: 0 0 0.4rem; }
    .final-score { font-size: 1.1rem; color: var(--neon-pink); margin: 0.5rem 0 1.2rem; }
    .overlay-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .bottom-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 680px) { .bottom-grid { grid-template-columns: 1fr; } }
    .panel { padding: 1rem 1.2rem; }
    .touch-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin-top: 0.7rem; }
    .mini-board { margin: 0.65rem 0 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.88rem; }
    .mini-board li { display: flex; justify-content: space-between; }
  `],
})
export class PongPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('courtCanvas') courtCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('vrP1') vrP1?: ElementRef<AFrameEntity>;
  @ViewChild('vrP2') vrP2?: ElementRef<AFrameEntity>;
  @ViewChild('vrBall') vrBall?: ElementRef<AFrameEntity>;

  private readonly gateway = inject(GraphqlGateway);
  private readonly engine = new PongEngine('ai');
  private rafId: number | null = null;
  private lastFrame = 0;

  readonly width = PONG_WIDTH;
  readonly height = PONG_HEIGHT;
  readonly winScore = WIN_SCORE;

  readonly input = { p1Up: false, p1Down: false, p2Up: false, p2Down: false };

  readonly viewMode = signal<'vr' | '2d'>('vr');
  readonly mode = signal<PongMode>('ai');
  readonly p1Score = signal(0);
  readonly p2Score = signal(0);
  readonly rally = signal(0);
  readonly bestRally = signal(0);
  readonly paused = signal(false);
  readonly winner = signal<'P1' | 'P2' | null>(null);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly leaderboard = signal<ScoreEntry[]>([]);

  async ngAfterViewInit(): Promise<void> {
    this.syncSignals();
    this.lastFrame = performance.now();
    this.loop(this.lastFrame);
    this.leaderboard.set(await this.gateway.getLeaderboard('cyber-pong', 5));
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
  }

  setViewMode(mode: 'vr' | '2d'): void {
    this.viewMode.set(mode);
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.key === 'w' || event.key === 'W') this.input.p1Up = true;
    if (event.key === 's' || event.key === 'S') this.input.p1Down = true;
    if (event.key === 'ArrowUp') {
      if (this.mode() === 'ai') this.input.p1Up = true;
      else this.input.p2Up = true;
    }
    if (event.key === 'ArrowDown') {
      if (this.mode() === 'ai') this.input.p1Down = true;
      else this.input.p2Down = true;
    }
    if (event.key === ' ') this.togglePause();
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    if (event.key === 'w' || event.key === 'W') this.input.p1Up = false;
    if (event.key === 's' || event.key === 'S') this.input.p1Down = false;
    if (event.key === 'ArrowUp') {
      this.input.p1Up = false;
      this.input.p2Up = false;
    }
    if (event.key === 'ArrowDown') {
      this.input.p1Down = false;
      this.input.p2Down = false;
    }
  }

  setMode(mode: PongMode): void {
    this.mode.set(mode);
    this.engine.setMode(mode);
    this.submitted.set(false);
    this.syncSignals();
  }

  togglePause(): void {
    this.engine.togglePause();
    this.syncSignals();
  }

  restart(): void {
    this.engine.reset();
    this.submitted.set(false);
    this.syncSignals();
  }

  async submitScore(): Promise<void> {
    this.submitting.set(true);
    try {
      await this.gateway.submitScore('cyber-pong', this.p1Score(), Math.max(1, this.bestRally()));
      this.submitted.set(true);
      this.leaderboard.set(await this.gateway.getLeaderboard('cyber-pong', 5));
    } finally {
      this.submitting.set(false);
    }
  }

  private loop = (now: number): void => {
    const dt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    this.engine.step(dt, this.input);
    this.syncSignals();
    this.syncVrEntities();
    this.draw2d();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private syncSignals(): void {
    const st = this.engine.getState();
    this.p1Score.set(st.p1Score);
    this.p2Score.set(st.p2Score);
    this.rally.set(st.rally);
    this.bestRally.set(st.bestRally);
    this.paused.set(st.paused);
    this.winner.set(st.winner);
  }

  private syncVrEntities(): void {
    if (this.viewMode() !== 'vr') return;
    const st = this.engine.getState();
    const toVrX = (px: number) => ((px / PONG_WIDTH) - 0.5) * 7.2;
    const toVrY = (py: number) => (0.5 - (py / PONG_HEIGHT)) * 4.2;

    this.vrP1?.nativeElement.object3D?.position.set(toVrX(24 + PADDLE_WIDTH / 2), toVrY(st.p1Y + PADDLE_HEIGHT / 2), 0.08);
    this.vrP2?.nativeElement.object3D?.position.set(toVrX(PONG_WIDTH - 24 - PADDLE_WIDTH / 2), toVrY(st.p2Y + PADDLE_HEIGHT / 2), 0.08);
    this.vrBall?.nativeElement.object3D?.position.set(toVrX(st.ballX), toVrY(st.ballY), 0.1);
  }

  private draw2d(): void {
    const canvas = this.courtCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = this.engine.getState();
    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, PONG_WIDTH, PONG_HEIGHT);

    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PONG_WIDTH / 2, 0);
    ctx.lineTo(PONG_WIDTH / 2, PONG_HEIGHT);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#00f5d4';
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = 14;
    ctx.fillRect(24, st.p1Y, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ff2e97';
    ctx.shadowColor = '#ff2e97';
    ctx.shadowBlur = 14;
    ctx.fillRect(PONG_WIDTH - 24 - PADDLE_WIDTH, st.p2Y, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffb703';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(st.ballX, st.ballY, BALL_SIZE / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
