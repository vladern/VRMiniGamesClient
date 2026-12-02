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
          <h1>Neon Tetris <span class="vr-tag mono">VR 3D + PC</span></h1>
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
                background="color: #060811"
              >
                <a-sky color="#050712"></a-sky>
                <a-light type="ambient" color="#b8c4ff" intensity="0.7"></a-light>
                <a-light type="point" color="#00f5d4" intensity="1.4" position="0 4 -2"></a-light>
                <a-light type="point" color="#ff2e97" intensity="1.1" position="-3 2 -3"></a-light>

                <!-- Cyber Grid Floor -->
                <a-plane
                  position="0 0 -4"
                  rotation="-90 0 0"
                  width="18"
                  height="18"
                  material="color: #0b1024; wireframe: true; opacity: 0.45"
                ></a-plane>

                <!-- Tetris 3D Frame -->
                <a-entity position="0 2.6 -4.6">
                  <!-- Backboard -->
                  <a-plane
                    [attr.width]="boardCols * vrCell + 0.14"
                    [attr.height]="boardRows * vrCell + 0.14"
                    position="0 0 -0.14"
                    material="color: #0a0f1f; opacity: 0.92"
                  ></a-plane>
                  <!-- Neon Border Bars -->
                  <a-box [attr.width]="boardCols * vrCell + 0.24" height="0.06" depth="0.18" [attr.position]="'0 ' + (boardRows * vrCell / 2 + 0.06) + ' 0'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.7"></a-box>
                  <a-box [attr.width]="boardCols * vrCell + 0.24" height="0.06" depth="0.18" [attr.position]="'0 ' + (-boardRows * vrCell / 2 - 0.06) + ' 0'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.7"></a-box>
                  <a-box width="0.06" [attr.height]="boardRows * vrCell + 0.16" depth="0.18" [attr.position]="(-boardCols * vrCell / 2 - 0.09) + ' 0 0'" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.6"></a-box>
                  <a-box width="0.06" [attr.height]="boardRows * vrCell + 0.16" depth="0.18" [attr.position]="(boardCols * vrCell / 2 + 0.09) + ' 0 0'" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.6"></a-box>

                  <!-- 3D Voxels (Locked + Ghost + Active) -->
                  @for (cube of vrCubes(); track cube.key) {
                    <a-box
                      [attr.position]="cube.position"
                      [attr.width]="vrCell - 0.025"
                      [attr.height]="vrCell - 0.025"
                      [attr.depth]="vrCell - 0.025"
                      [attr.material]="'color: ' + cube.color + '; emissive: ' + cube.color + '; emissiveIntensity: ' + (cube.opacity < 1 ? 0.15 : 0.45) + '; opacity: ' + cube.opacity + '; transparent: ' + (cube.opacity < 1)"
                    ></a-box>
                  }

                  <!-- Floating 3D Scoreboard -->
                  <a-entity position="2.1 1.4 0">
                    <a-text value="NEON TETRIS VR" color="#00f5d4" width="4.2" position="0 0.55 0"></a-text>
                    <a-text [attr.value]="'SCORE: ' + score()" color="#ffffff" width="3.8" position="0 0.15 0"></a-text>
                    <a-text [attr.value]="'LINES: ' + lines()" color="#98a0b8" width="3.4" position="0 -0.2 0"></a-text>
                    <a-text [attr.value]="'LEVEL: ' + level()" color="#ff2e97" width="3.4" position="0 -0.55 0"></a-text>
                  </a-entity>
                </a-entity>

                <!-- VR Gaze / Laser Interactive Controls -->
                <a-entity position="0 0.35 -3.6" rotation="-22 0 0">
                  <a-box class="vr-btn" position="-1.2 0 0" width="0.65" height="0.28" depth="0.1" material="color: #1a2238; emissive: #00f5d4; emissiveIntensity: 0.25" (click)="moveLeft()">
                    <a-text value="LEFT" align="center" color="#00f5d4" width="2.4" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="-0.4 0 0" width="0.65" height="0.28" depth="0.1" material="color: #1a2238; emissive: #9b5de5; emissiveIntensity: 0.35" (click)="rotate()">
                    <a-text value="ROTATE" align="center" color="#ffffff" width="2.2" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="0.4 0 0" width="0.65" height="0.28" depth="0.1" material="color: #1a2238; emissive: #00f5d4; emissiveIntensity: 0.25" (click)="moveRight()">
                    <a-text value="RIGHT" align="center" color="#00f5d4" width="2.4" position="0 0 0.06"></a-text>
                  </a-box>
                  <a-box class="vr-btn" position="1.25 0 0" width="0.75" height="0.28" depth="0.1" material="color: #2b1028; emissive: #ff2e97; emissiveIntensity: 0.4" (click)="hardDrop()">
                    <a-text value="DROP" align="center" color="#ffffff" width="2.4" position="0 0 0.06"></a-text>
                  </a-box>
                </a-entity>

                <!-- Camera + VR Laser Controllers + Desktop Mouse Raycaster -->
                <a-entity position="0 1.6 0">
                  <a-camera look-controls="enabled: true" wasd-controls="enabled: false">
                    <a-entity cursor="rayOrigin: mouse" raycaster="objects: .vr-btn"></a-entity>
                  </a-camera>
                  <a-entity laser-controls="hand: left" raycaster="objects: .vr-btn"></a-entity>
                  <a-entity laser-controls="hand: right" raycaster="objects: .vr-btn"></a-entity>
                </a-entity>
              </a-scene>
              <p class="vr-tip mono">
                PC: Arrow Keys / WASD + Space · VR Headset: Click "VR" button bottom-right & aim controllers at buttons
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
    a-scene { width: 100%; height: 540px; display: block; border-radius: 12px; overflow: hidden; border: 1px solid rgba(0, 245, 212, 0.28); }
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
  private readonly engine = new TetrisEngine();
  private rafId: number | null = null;
  private lastTick = 0;

  readonly boardCols = BOARD_COLS;
  readonly boardRows = BOARD_ROWS;
  readonly vrCell = VR_CELL;
  readonly boardWidth = BOARD_COLS * CELL_SIZE;
  readonly boardHeight = BOARD_ROWS * CELL_SIZE;

  readonly viewMode = signal<'vr' | '2d'>('vr');
  readonly vrCubes = signal<VrCube[]>([]);
  readonly score = signal(0);
  readonly lines = signal(0);
  readonly level = signal(1);
  readonly gameOver = signal(false);
  readonly paused = signal(false);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly leaderboard = signal<ScoreEntry[]>([]);

  async ngAfterViewInit(): Promise<void> {
    this.syncSignals();
    this.draw();
    this.lastTick = performance.now();
    this.loop(this.lastTick);
    this.leaderboard.set(await this.gateway.getLeaderboard('neon-tetris', 5));
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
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
    this.engine.move(-1, 0);
    this.syncSignals();
    this.draw();
  }

  moveRight(): void {
    this.engine.move(1, 0);
    this.syncSignals();
    this.draw();
  }

  softDrop(): void {
    this.engine.tick();
    this.syncSignals();
    this.draw();
  }

  rotate(): void {
    this.engine.rotate();
    this.syncSignals();
    this.draw();
  }

  hardDrop(): void {
    this.engine.hardDrop();
    this.syncSignals();
    this.draw();
  }

  togglePause(): void {
    this.engine.togglePause();
    this.syncSignals();
  }

  restart(): void {
    this.engine.reset();
    this.submitted.set(false);
    this.syncSignals();
    this.draw();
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
      this.syncSignals();
      this.draw();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private syncSignals(): void {
    const st = this.engine.getState();
    this.score.set(st.score);
    this.lines.set(st.lines);
    this.level.set(st.level);
    this.gameOver.set(st.gameOver);
    this.paused.set(st.paused);

    // Sync 3D A-Frame voxel array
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
          cubes.push({ key: `b-${r}-${c}`, position: toPos(c, r, 0), color, opacity: 1 });
        }
      }
    }

    const ghostY = this.engine.getGhostY();
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          cubes.push({
            key: `g-${r}-${c}`,
            position: toPos(st.active.x + c, ghostY + r, -0.02),
            color: st.active.color,
            opacity: 0.22,
          });
        }
      }
    }

    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          cubes.push({
            key: `a-${r}-${c}`,
            position: toPos(st.active.x + c, st.active.y + r, 0.02),
            color: st.active.color,
            opacity: 1,
          });
        }
      }
    }

    this.vrCubes.set(cubes);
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
