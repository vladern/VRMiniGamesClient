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
import { SoundService } from '../../../core/infrastructure/sound.service';
import type { ScoreEntry } from '../../../core/domain/models';
import {
  BOARD_COLS,
  BOARD_ROWS,
  PIECE_COLORS,
  TetrisEngine,
  createPiece,
} from '../domain/tetris.engine';

const CELL_SIZE = 26;
const VR_CELL = 0.22;

interface VrCube {
  key: string;
  position: string;
  color: string;
  opacity: number;
  emissive: number;
  wireframe?: boolean;
}

interface HardDropBeam {
  x: number;
  centerY: number;
  height: number;
  bottomY: number;
  color: string;
}

@Component({
  selector: 'vrmg-tetris-page',
  standalone: true,
  imports: [RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <a routerLink="/" class="back-link mono">← Back to Arcade Hub</a>
          <h1>Neon Tetris <span class="vr-tag mono">Stereoscopic VR Cockpit + PC</span></h1>
        </div>
        <div class="header-actions">
          <button
            class="btn"
            [class.btn-primary]="viewMode() === 'vr'"
            [class.btn-ghost]="viewMode() !== 'vr'"
            (click)="setViewMode('vr')"
          >
            VR 3D Cockpit
          </button>
          <button
            class="btn"
            [class.btn-primary]="viewMode() === '2d'"
            [class.btn-ghost]="viewMode() !== '2d'"
            (click)="setViewMode('2d')"
          >
            2D Classic
          </button>
          <button class="btn btn-ghost" (click)="togglePause()">
            {{ paused() ? 'Resume (P)' : 'Pause (P)' }}
          </button>
          <button class="btn btn-pink" (click)="restart()">Restart</button>
        </div>
      </div>

      <div class="game-grid">
        <div class="stage-card card">
          @if (viewMode() === 'vr') {
            <div class="vr-stage">
              <a-scene
                embedded
                renderer="antialias: true; colorManagement: true"
                vr-mode-ui="enabled: true"
                background="color: #040610"
              >
                <a-sky color="#040610"></a-sky>
                <a-light type="ambient" color="#b8c4ff" intensity="0.68"></a-light>
                <a-light type="point" color="#00f5d4" intensity="1.45" position="0 4.2 -2.2"></a-light>
                <a-light type="point" color="#ff2e97" intensity="1.2" position="-3.2 2.2 -3.2"></a-light>

                <!-- Deep Stereoscopic Synthwave Environment (Parallax Horizon & Obelisks) -->
                <a-plane
                  position="0 0 -6"
                  rotation="-90 0 0"
                  width="24"
                  height="24"
                  segments-width="18"
                  segments-height="18"
                  material="color: #00f5d4; wireframe: true; opacity: 0.2"
                ></a-plane>

                <a-torus
                  radius="4.6"
                  radius-tubular="0.04"
                  position="0 2.8 -11.5"
                  material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.7; opacity: 0.55; transparent: true"
                  [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 0 0 360; loop: true; dur: 30000; easing: linear'"
                ></a-torus>

                <!-- Multi-Depth Neon Pillars for Strong Binocular Parallax -->
                <a-box width="0.12" height="5.5" depth="0.12" position="-4.2 2.5 -7.2" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.55"></a-box>
                <a-box width="0.12" height="5.5" depth="0.12" position="4.2 2.5 -7.2" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.55"></a-box>
                <a-box width="0.12" height="6.5" depth="0.12" position="-5.6 2.8 -10.4" material="color: #9b5de5; emissive: #9b5de5; emissiveIntensity: 0.5"></a-box>
                <a-box width="0.12" height="6.5" depth="0.12" position="5.6 2.8 -10.4" material="color: #9b5de5; emissive: #9b5de5; emissiveIntensity: 0.5"></a-box>

                <a-icosahedron
                  radius="0.38"
                  position="-3.4 4.1 -6.4"
                  material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.6; wireframe: true"
                  [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 360 360 0; loop: true; dur: 17000; easing: linear'"
                ></a-icosahedron>
                <a-icosahedron
                  radius="0.42"
                  position="3.4 4.1 -6.8"
                  material="color: #ffb703; emissive: #ffb703; emissiveIntensity: 0.6; wireframe: true"
                  [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 0 360 360; loop: true; dur: 19000; easing: linear'"
                ></a-icosahedron>

                <!-- Recessed 3D Voxel Well Shaft (Z = -4.5m) -->
                <a-entity position="0 2.55 -4.5">
                  <!-- Deep Back Matrix + Translucent Side Shaft Walls -->
                  <a-plane
                    [attr.width]="boardCols * vrCell + 0.12"
                    [attr.height]="boardRows * vrCell + 0.12"
                    position="0 0 -0.18"
                    material="color: #080d1d; opacity: 0.94"
                  ></a-plane>
                  <a-plane
                    [attr.width]="boardCols * vrCell"
                    [attr.height]="boardRows * vrCell"
                    segments-width="10"
                    segments-height="20"
                    position="0 0 -0.16"
                    material="color: #00f5d4; wireframe: true; opacity: 0.14; transparent: true"
                  ></a-plane>
                  <!-- Left & Right Depth Shaft Walls (0.42m Z-depth!) -->
                  <a-box width="0.03" [attr.height]="boardRows * vrCell + 0.16" depth="0.42" [attr.position]="(-boardCols * vrCell / 2 - 0.07) + ' 0 -0.02'" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.45; opacity: 0.42; transparent: true"></a-box>
                  <a-box width="0.03" [attr.height]="boardRows * vrCell + 0.16" depth="0.42" [attr.position]="(boardCols * vrCell / 2 + 0.07) + ' 0 -0.02'" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.45; opacity: 0.42; transparent: true"></a-box>

                  <!-- Front & Back Neon Frame Rails -->
                  <a-box [attr.width]="boardCols * vrCell + 0.24" height="0.055" depth="0.44" [attr.position]="'0 ' + (boardRows * vrCell / 2 + 0.06) + ' -0.02'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.75"></a-box>
                  <a-box [attr.width]="boardCols * vrCell + 0.24" height="0.055" depth="0.44" [attr.position]="'0 ' + (-boardRows * vrCell / 2 - 0.06) + ' -0.02'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.75"></a-box>

                  <!-- Stereoscopically Z-Layered 3D Voxels (Ghost z=-0.05, Locked z=0, Active z=+0.08) -->
                  @for (cube of vrCubes(); track cube.key) {
                    <a-box
                      [attr.position]="cube.position"
                      [attr.width]="vrCell - 0.024"
                      [attr.height]="vrCell - 0.024"
                      [attr.depth]="vrCell - 0.01"
                      [attr.material]="'color: ' + cube.color + '; emissive: ' + cube.color + '; emissiveIntensity: ' + cube.emissive + '; opacity: ' + cube.opacity + '; transparent: ' + (cube.opacity < 1) + '; wireframe: ' + (cube.wireframe ? 'true' : 'false')"
                    ></a-box>
                  }

                  <!-- 3D Vertical Hard-Drop Plasma Beam Animation -->
                  @if (hardDropBeam(); as beam) {
                    <a-box
                      [attr.position]="beam.x + ' ' + beam.centerY + ' 0.06'"
                      [attr.width]="vrCell * 1.6"
                      [attr.height]="beam.height"
                      depth="0.16"
                      [attr.material]="'color: ' + beam.color + '; emissive: ' + beam.color + '; emissiveIntensity: 1.0; opacity: 0.48; transparent: true'"
                    ></a-box>
                    <a-ring
                      [attr.position]="beam.x + ' ' + beam.bottomY + ' 0.12'"
                      rotation="-75 0 0"
                      radius-inner="0.16"
                      radius-outer="0.36"
                      [attr.material]="'color: #ffffff; emissive: ' + beam.color + '; emissiveIntensity: 1.0; opacity: 0.85; transparent: true; side: double'"
                    ></a-ring>
                  }

                  <!-- 3D Line-Clear Horizontal Shockwave Beams -->
                  @for (ry of clearedRowYs(); track ry) {
                    <a-box
                      [attr.position]="'0 ' + ry + ' 0.14'"
                      [attr.width]="boardCols * vrCell + 0.55"
                      [attr.height]="vrCell * 0.92"
                      depth="0.28"
                      material="color: #ffffff; emissive: #00f5d4; emissiveIntensity: 1.0; opacity: 0.85; transparent: true"
                    ></a-box>
                  }
                </a-entity>

                <!-- Angled Left Stereoscopic Telemetry Monolith (Closer in Z = -3.8m) -->
                <a-entity position="-2.25 2.55 -3.8" rotation="0 28 0">
                  <a-plane width="1.45" height="1.65" material="color: #091024; opacity: 0.82; transparent: true"></a-plane>
                  <a-box width="1.48" height="0.035" depth="0.04" position="0 0.83 0.01" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.8"></a-box>
                  <a-box width="1.48" height="0.035" depth="0.04" position="0 -0.83 0.01" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.8"></a-box>
                  <a-text value="TELEMETRY" align="center" color="#00f5d4" width="2.8" position="0 0.58 0.02"></a-text>
                  <a-text [attr.value]="'SCORE: ' + score()" align="center" color="#ffffff" width="2.9" position="0 0.2 0.02"></a-text>
                  <a-text [attr.value]="'LINES: ' + lines()" align="center" color="#98a0b8" width="2.7" position="0 -0.15 0.02"></a-text>
                  <a-text [attr.value]="'LEVEL: ' + level()" align="center" color="#ff2e97" width="2.9" position="0 -0.5 0.02"></a-text>
                </a-entity>

                <!-- Angled Right 3D Rotating Next-Piece Hologram Pedestal (Closer in Z = -3.8m) -->
                <a-entity position="2.25 2.55 -3.8" rotation="0 -28 0">
                  <a-plane width="1.35" height="1.45" position="0 0 -0.18" material="color: #091024; opacity: 0.78; transparent: true"></a-plane>
                  <a-text value="NEXT HOLOGRAM" align="center" color="#ffb703" width="2.5" position="0 0.52 0.02"></a-text>

                  <!-- Spinning 3D Next Piece Cluster -->
                  <a-entity
                    position="0 0.02 0.12"
                    [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 0 360 0; loop: true; dur: 7500; easing: linear'"
                  >
                    @for (nc of vrNextCubes(); track nc.key) {
                      <a-box
                        [attr.position]="nc.position"
                        width="0.165"
                        height="0.165"
                        depth="0.165"
                        [attr.material]="'color: ' + nc.color + '; emissive: ' + nc.color + '; emissiveIntensity: 0.75'"
                      ></a-box>
                    }
                  </a-entity>

                  <!-- Hologram Projector Base Ring -->
                  <a-ring
                    position="0 -0.45 0.12"
                    rotation="-85 0 0"
                    radius-inner="0.28"
                    radius-outer="0.38"
                    material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.85; opacity: 0.75; transparent: true; side: double"
                  ></a-ring>
                </a-entity>

                <!-- Interactive 5-Button VR Laser Cockpit Deck -->
                <a-entity position="0 0.38 -3.45" rotation="-24 0 0">
                  <a-box class="vr-btn" position="-1.4 0 0" width="0.6" height="0.28" depth="0.1" material="color: #1a2238; emissive: #00f5d4; emissiveIntensity: 0.28" (click)="moveLeft()">
                    <a-text value="LEFT" align="center" color="#00f5d4" width="2.2" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="-0.7 0 0" width="0.62" height="0.28" depth="0.1" material="color: #1a2238; emissive: #9b5de5; emissiveIntensity: 0.38" (click)="rotate()">
                    <a-text value="ROTATE" align="center" color="#ffffff" width="2.1" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="0 0 0" width="0.58" height="0.28" depth="0.1" material="color: #1a2238; emissive: #ffb703; emissiveIntensity: 0.3" (click)="softDrop()">
                    <a-text value="SOFT" align="center" color="#ffb703" width="2.1" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="0.7 0 0" width="0.6" height="0.28" depth="0.1" material="color: #1a2238; emissive: #00f5d4; emissiveIntensity: 0.28" (click)="moveRight()">
                    <a-text value="RIGHT" align="center" color="#00f5d4" width="2.2" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="1.45 0 0" width="0.72" height="0.28" depth="0.1" material="color: #2b1028; emissive: #ff2e97; emissiveIntensity: 0.48" (click)="hardDrop()">
                    <a-text value="DROP" align="center" color="#ffffff" width="2.3" position="0 0 0.06"></a-text>
                  </a-box>
                </a-entity>

                <!-- Camera + VR Laser Controllers + Desktop Mouse Raycaster -->
                <a-entity position="0 0.75 0.35">
                  <a-camera position="0 1.6 0" look-controls="mouseEnabled: false; touchEnabled: false" wasd-controls="enabled: false">
                    <a-entity cursor="rayOrigin: mouse" raycaster="objects: .vr-btn"></a-entity>
                  </a-camera>
                  <a-entity laser-controls="hand: left" raycaster="objects: .vr-btn"></a-entity>
                  <a-entity laser-controls="hand: right" raycaster="objects: .vr-btn"></a-entity>
                </a-entity>
              </a-scene>
              <p class="vr-tip mono">
                PC: Arrow Keys / WASD + Space · VR Headset: Click "VR" bottom-right & aim laser controllers at the 3D cockpit deck
              </p>
            </div>
          } @else {
            <div class="board-2d">
              <canvas
                #boardCanvas
                [width]="boardWidth"
                [height]="boardHeight"
                class="game-canvas"
              ></canvas>
            </div>
          }

          @if (gameOver()) {
            <div class="overlay">
              <div class="overlay-box card">
                <p class="eyebrow mono">SESSION COMPLETE</p>
                <h2>Game Over</h2>
                <p class="final-score mono">{{ score() }} pts · Lvl {{ level() }}</p>
                <div class="overlay-actions">
                  <button
                    class="btn btn-primary"
                    [disabled]="submitting() || submitted()"
                    (click)="submitScore()"
                  >
                    {{ submitted() ? 'Score Saved ✓' : submitting() ? 'Saving...' : 'Submit to Leaderboard' }}
                  </button>
                  <button class="btn btn-ghost" (click)="restart()">Play Again</button>
                </div>
              </div>
            </div>
          }
        </div>

        <aside class="hud-column">
          <div class="card hud-card">
            <div class="stat-row">
              <span class="label mono">SCORE</span>
              <strong class="value mono cyan">{{ score() }}</strong>
            </div>
            <div class="stat-row">
              <span class="label mono">LINES</span>
              <strong class="value mono">{{ lines() }}</strong>
            </div>
            <div class="stat-row">
              <span class="label mono">LEVEL</span>
              <strong class="value mono pink">{{ level() }}</strong>
            </div>
          </div>

          <div class="card hud-card">
            <span class="label mono">NEXT PIECE</span>
            <canvas #nextCanvas width="120" height="90" class="next-canvas"></canvas>
          </div>

          <div class="card hud-card controls-card">
            <span class="label mono">CONTROLS (PC & TOUCH)</span>
            <p class="hint">← / → Move · ↑ Rotate · ↓ Soft Drop · Space Hard Drop · P Pause</p>
            <div class="touch-pad">
              <button class="btn btn-ghost" (click)="moveLeft()">←</button>
              <button class="btn btn-ghost" (click)="rotate()">↻</button>
              <button class="btn btn-ghost" (click)="moveRight()">→</button>
              <button class="btn btn-ghost" (click)="softDrop()">↓</button>
              <button class="btn btn-primary span-2" (click)="hardDrop()">HARD DROP</button>
            </div>
          </div>

          <div class="card hud-card">
            <span class="label mono">TOP SCORES</span>
            @if (leaderboard().length === 0) {
              <p class="hint">No scores yet.</p>
            } @else {
              <ol class="mini-board">
                @for (entry of leaderboard(); track entry.id) {
                  <li>
                    <span>{{ entry.playerName }}</span>
                    <strong class="mono cyan">{{ entry.score }}</strong>
                  </li>
                }
              </ol>
            }
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .game-shell { max-width: 1120px; margin: 0 auto; padding: 1.5rem 1.25rem 3rem; }
    .game-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: 1.25rem; flex-wrap: wrap; }
    .back-link { font-size: 0.8rem; color: var(--neon-cyan); display: inline-block; margin-bottom: 0.35rem; }
    h1 { margin: 0; font-size: 1.75rem; display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .vr-tag { font-size: 0.72rem; padding: 0.25rem 0.55rem; border-radius: 6px; background: rgba(0, 245, 212, 0.14); color: var(--neon-cyan); border: 1px solid rgba(0, 245, 212, 0.35); }
    .header-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .game-grid { display: grid; grid-template-columns: 1fr 290px; gap: 1.25rem; align-items: start; }
    @media (max-width: 880px) { .game-grid { grid-template-columns: 1fr; } }
    .stage-card { position: relative; padding: 1rem; overflow: hidden; }
    .vr-stage { display: flex; flex-direction: column; gap: 0.6rem; }
    a-scene { width: 100%; height: 540px; display: block; border-radius: 12px; overflow: hidden; border: 1px solid rgba(0, 245, 212, 0.28); box-shadow: 0 0 36px rgba(0, 245, 212, 0.08); }
    .vr-tip { margin: 0; font-size: 0.76rem; color: var(--text-muted); text-align: center; }
    .board-2d { display: flex; justify-content: center; padding: 0.5rem; }
    .game-canvas { background: #060811; border-radius: 10px; border: 1px solid rgba(0, 245, 212, 0.25); box-shadow: 0 0 30px rgba(0, 245, 212, 0.08); }
    .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 17, 0.84); border-radius: var(--radius-lg); padding: 1rem; z-index: 10; }
    .overlay-box { text-align: center; padding: 1.5rem; max-width: 300px; width: 100%; }
    .eyebrow { font-size: 0.72rem; color: var(--neon-pink); letter-spacing: 0.12em; margin: 0 0 0.4rem; }
    .final-score { font-size: 1.25rem; color: var(--neon-cyan); margin: 0.5rem 0 1.2rem; }
    .overlay-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .hud-column { display: flex; flex-direction: column; gap: 1rem; }
    .hud-card { padding: 1rem 1.15rem; }
    .stat-row { display: flex; justify-content: space-between; align-items: center; padding: 0.3rem 0; }
    .label { font-size: 0.74rem; color: var(--text-muted); letter-spacing: 0.08em; display: block; }
    .value { font-size: 1.25rem; }
    .cyan { color: var(--neon-cyan); }
    .pink { color: var(--neon-pink); }
    .next-canvas { display: block; margin: 0.65rem auto 0; background: #060811; border-radius: 8px; border: 1px solid var(--border-subtle); }
    .hint { font-size: 0.82rem; color: var(--text-muted); margin: 0.45rem 0 0.75rem; line-height: 1.45; }
    .touch-pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.45rem; }
    .span-2 { grid-column: span 2; }
    .mini-board { margin: 0.6rem 0 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.88rem; }
    .mini-board li { display: flex; justify-content: space-between; }
  `],
})
export class TetrisPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('boardCanvas') boardCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('nextCanvas') nextCanvas!: ElementRef<HTMLCanvasElement>;

  private readonly gateway = inject(GraphqlGateway);
  private readonly sound = inject(SoundService);
  private readonly engine = new TetrisEngine();
  private rafId: number | null = null;
  private lastTick = 0;
  private beamTimeout: ReturnType<typeof setTimeout> | null = null;
  private clearTimeout: ReturnType<typeof setTimeout> | null = null;
  private wasGameOver = false;

  readonly boardCols = BOARD_COLS;
  readonly boardRows = BOARD_ROWS;
  readonly vrCell = VR_CELL;
  readonly boardWidth = BOARD_COLS * CELL_SIZE;
  readonly boardHeight = BOARD_ROWS * CELL_SIZE;

  readonly viewMode = signal<'vr' | '2d'>('vr');
  readonly vrCubes = signal<VrCube[]>([]);
  readonly vrNextCubes = signal<{ key: string; position: string; color: string }[]>([]);
  readonly hardDropBeam = signal<HardDropBeam | null>(null);
  readonly clearedRowYs = signal<number[]>([]);
  readonly reducedMotion = signal(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  readonly score = signal(0);
  readonly lines = signal(0);
  readonly level = signal(1);
  readonly gameOver = signal(false);
  readonly paused = signal(false);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly leaderboard = signal<ScoreEntry[]>([]);

  async ngAfterViewInit(): Promise<void> {
    this.sound.setSceneActive(true);
    this.syncSignals();
    this.draw();
    this.lastTick = performance.now();
    this.loop(this.lastTick);
    this.leaderboard.set(await this.gateway.getLeaderboard('neon-tetris', 5));
  }

  ngOnDestroy(): void {
    this.sound.setSceneActive(false);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    if (this.beamTimeout) clearTimeout(this.beamTimeout);
    if (this.clearTimeout) clearTimeout(this.clearTimeout);
  }

  setViewMode(mode: 'vr' | '2d'): void {
    this.viewMode.set(mode);
    setTimeout(() => this.draw(), 0);
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space', ' '].includes(event.key)) {
      event.preventDefault();
    }
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.moveLeft();
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.moveRight();
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.softDrop();
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.rotate();
        break;
      case ' ':
        this.hardDrop();
        break;
      case 'p':
      case 'P':
        this.togglePause();
        break;
    }
  }

  moveLeft(): void {
    if (this.engine.move(-1, 0)) {
      this.sound.playMove(this.getActivePan());
    }
    this.afterEngineStep();
  }

  moveRight(): void {
    if (this.engine.move(1, 0)) {
      this.sound.playMove(this.getActivePan());
    }
    this.afterEngineStep();
  }

  softDrop(): void {
    this.engine.tick();
    this.sound.playSoftDrop(this.getActivePan());
    this.afterEngineStep();
  }

  rotate(): void {
    if (this.engine.rotate()) {
      this.sound.playRotate(this.getActivePan());
    }
    this.afterEngineStep();
  }

  hardDrop(): void {
    const st = this.engine.getState();
    if (st.gameOver || st.paused) return;

    const startY = st.active.y;
    const ghostY = this.engine.getGhostY();
    const pan = this.getActivePan();
    const centerCol = st.active.x + st.active.matrix[0].length / 2 - 0.5;
    const dropColor = st.active.color;

    const dropped = this.engine.hardDrop();
    this.sound.playHardDrop(pan);

    if (dropped > 0) {
      const topVrY = ((BOARD_ROWS - 1) / 2 - startY) * VR_CELL;
      const bottomVrY = ((BOARD_ROWS - 1) / 2 - (ghostY + 1)) * VR_CELL;
      const centerX = (centerCol - (BOARD_COLS - 1) / 2) * VR_CELL;
      this.hardDropBeam.set({
        x: Number(centerX.toFixed(3)),
        centerY: Number(((topVrY + bottomVrY) / 2).toFixed(3)),
        height: Number(Math.max(VR_CELL, topVrY - bottomVrY).toFixed(3)),
        bottomY: Number(bottomVrY.toFixed(3)),
        color: dropColor,
      });
      if (this.beamTimeout) clearTimeout(this.beamTimeout);
      this.beamTimeout = setTimeout(() => this.hardDropBeam.set(null), 240);
    }

    this.afterEngineStep();
  }

  togglePause(): void {
    this.engine.togglePause();
    this.syncSignals();
    this.sound.setSceneActive(!this.paused() && !this.gameOver());
  }

  restart(): void {
    this.engine.reset();
    this.wasGameOver = false;
    this.submitted.set(false);
    this.hardDropBeam.set(null);
    this.clearedRowYs.set([]);
    this.syncSignals();
    this.draw();
    this.sound.setSceneActive(true);
  }

  async submitScore(): Promise<void> {
    this.submitting.set(true);
    try {
      await this.gateway.submitScore('neon-tetris', this.score(), this.level());
      this.submitted.set(true);
      this.leaderboard.set(await this.gateway.getLeaderboard('neon-tetris', 5));
    } finally {
      this.submitting.set(false);
    }
  }

  private loop = (now: number): void => {
    const interval = this.engine.getDropIntervalMs();
    if (now - this.lastTick >= interval) {
      this.engine.tick();
      this.lastTick = now;
      this.afterEngineStep();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private afterEngineStep(): void {
    const cleared = this.engine.consumeClearedRows();
    if (cleared.length > 0) {
      this.sound.playLineClear(cleared.length);
      const vrYs = cleared.map((row) => Number((((BOARD_ROWS - 1) / 2 - row) * VR_CELL).toFixed(3)));
      this.clearedRowYs.set(vrYs);
      if (this.clearTimeout) clearTimeout(this.clearTimeout);
      this.clearTimeout = setTimeout(() => this.clearedRowYs.set([]), 340);
    }

    this.syncSignals();
    this.draw();

    if (this.gameOver() && !this.wasGameOver) {
      this.wasGameOver = true;
      this.sound.playGameOver();
      this.sound.setSceneActive(false);
    }
  }

  private getActivePan(): number {
    const st = this.engine.getState();
    const centerCol = st.active.x + st.active.matrix[0].length / 2;
    return (centerCol - BOARD_COLS / 2) / (BOARD_COLS / 2);
  }

  private syncSignals(): void {
    const st = this.engine.getState();
    this.score.set(st.score);
    this.lines.set(st.lines);
    this.level.set(st.level);
    this.gameOver.set(st.gameOver);
    this.paused.set(st.paused);

    const cubes: VrCube[] = [];
    const toPos = (col: number, row: number, z = 0): string => {
      const x = (col - (BOARD_COLS - 1) / 2) * VR_CELL;
      const y = ((BOARD_ROWS - 1) / 2 - row) * VR_CELL;
      return `${x.toFixed(3)} ${y.toFixed(3)} ${z}`;
    };

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const color = st.board[r][c];
        if (color) {
          cubes.push({
            key: `b-${r}-${c}`,
            position: toPos(c, r, 0),
            color,
            opacity: 1,
            emissive: 0.45,
          });
        }
      }
    }

    const ghostY = this.engine.getGhostY();
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          cubes.push({
            key: `g-${r}-${c}`,
            position: toPos(st.active.x + c, ghostY + r, -0.05),
            color: st.active.color,
            opacity: 0.35,
            emissive: 0.25,
            wireframe: true,
          });
        }
      }
    }

    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          cubes.push({
            key: `a-${r}-${c}`,
            position: toPos(st.active.x + c, st.active.y + r, 0.08),
            color: st.active.color,
            opacity: 1,
            emissive: 0.72,
          });
        }
      }
    }

    this.vrCubes.set(cubes);

    // Sync 3D Next-Piece Hologram cubes
    const preview = createPiece(st.nextType);
    const nextCubes: { key: string; position: string; color: string }[] = [];
    const step = 0.185;
    const rows = preview.matrix.length;
    const cols = preview.matrix[0].length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (preview.matrix[r][c]) {
          const nx = (c - (cols - 1) / 2) * step;
          const ny = ((rows - 1) / 2 - r) * step;
          nextCubes.push({
            key: `n-${r}-${c}`,
            position: `${nx.toFixed(3)} ${ny.toFixed(3)} 0`,
            color: preview.color,
          });
        }
      }
    }
    this.vrNextCubes.set(nextCubes);
  }

  private draw(): void {
    const st = this.engine.getState();
    this.drawNextPiece(st.nextType);

    const canvas = this.boardCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, this.boardWidth, this.boardHeight);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= BOARD_COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL_SIZE, 0);
      ctx.lineTo(x * CELL_SIZE, this.boardHeight);
      ctx.stroke();
    }
    for (let y = 0; y <= BOARD_ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL_SIZE);
      ctx.lineTo(this.boardWidth, y * CELL_SIZE);
      ctx.stroke();
    }

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const color = st.board[r][c];
        if (color) this.drawCell(ctx, c, r, color, 1);
      }
    }

    const ghostY = this.engine.getGhostY();
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          this.drawCell(ctx, st.active.x + c, ghostY + r, st.active.color, 0.2);
        }
      }
    }

    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          this.drawCell(ctx, st.active.x + c, st.active.y + r, st.active.color, 1);
        }
      }
    }
  }

  private drawCell(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    color: string,
    alpha: number
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = alpha === 1 ? 8 : 0;
    ctx.fillRect(col * CELL_SIZE + 2, row * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    ctx.restore();
  }

  private drawNextPiece(type: keyof typeof PIECE_COLORS): void {
    const canvas = this.nextCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const preview = createPiece(type);
    const size = 20;
    const offsetX = (canvas.width - preview.matrix[0].length * size) / 2;
    const offsetY = (canvas.height - preview.matrix.length * size) / 2;

    ctx.fillStyle = preview.color;
    for (let r = 0; r < preview.matrix.length; r++) {
      for (let c = 0; c < preview.matrix[r].length; c++) {
        if (preview.matrix[r][c]) {
          ctx.fillRect(offsetX + c * size + 2, offsetY + r * size + 2, size - 4, size - 4);
        }
      }
    }
  }
}
