import {
  AfterViewInit,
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

@Component({
  selector: 'vrmg-tetris-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <a routerLink="/" class="back-link mono">← Back to Arcade Hub</a>
          <h1>Neon Tetris</h1>
        </div>
        <div class="header-actions">
          <button class="btn btn-ghost" (click)="togglePause()">
            {{ paused() ? 'Resume (P)' : 'Pause (P)' }}
          </button>
          <button class="btn btn-primary" (click)="restart()">Restart</button>
        </div>
      </div>

      <div class="game-grid">
        <div class="board-card card">
          <canvas
            #boardCanvas
            [width]="boardWidth"
            [height]="boardHeight"
            class="game-canvas"
          ></canvas>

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
            <span class="label mono">CONTROLS</span>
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
    .game-shell { max-width: 960px; margin: 0 auto; padding: 1.5rem 1.25rem 3rem; }
    .game-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: 1.25rem; flex-wrap: wrap; }
    .back-link { font-size: 0.8rem; color: var(--neon-cyan); display: inline-block; margin-bottom: 0.35rem; }
    h1 { margin: 0; font-size: 1.75rem; }
    .header-actions { display: flex; gap: 0.6rem; }
    .game-grid { display: grid; grid-template-columns: auto 1fr; gap: 1.5rem; align-items: start; }
    @media (max-width: 720px) { .game-grid { grid-template-columns: 1fr; justify-items: center; } .hud-column { width: 100%; } }
    .board-card { position: relative; padding: 1rem; display: flex; justify-content: center; }
    .game-canvas { background: #060811; border-radius: 10px; border: 1px solid rgba(0, 245, 212, 0.25); box-shadow: 0 0 30px rgba(0, 245, 212, 0.08); }
    .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 17, 0.82); border-radius: var(--radius-lg); padding: 1rem; }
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
  @ViewChild('boardCanvas') boardCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('nextCanvas') nextCanvas!: ElementRef<HTMLCanvasElement>;

  private readonly gateway = inject(GraphqlGateway);
  private readonly engine = new TetrisEngine();
  private rafId: number | null = null;
  private lastTick = 0;

  readonly boardWidth = BOARD_COLS * CELL_SIZE;
  readonly boardHeight = BOARD_ROWS * CELL_SIZE;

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
  }

  private draw(): void {
    const canvas = this.boardCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = this.engine.getState();
    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, this.boardWidth, this.boardHeight);

    // Subtle grid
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

    // Locked blocks
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const color = st.board[r][c];
        if (color) this.drawCell(ctx, c, r, color, 1);
      }
    }

    // Ghost piece
    const ghostY = this.engine.getGhostY();
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          this.drawCell(ctx, st.active.x + c, ghostY + r, st.active.color, 0.2);
        }
      }
    }

    // Active piece
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          this.drawCell(ctx, st.active.x + c, st.active.y + r, st.active.color, 1);
        }
      }
    }

    this.drawNextPiece(st.nextType);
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
