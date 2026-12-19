import { TetrisBag } from './tetris-bag';
import { clearFullRows, collides, lockPiece } from './tetris-board';
import { createTetrisState } from './tetris-state';
import type { PieceType, TetrisState } from './tetris.types';
import { BOARD_COLS, BOARD_ROWS, GARBAGE_COLOR, LINE_POINTS } from './tetris.constants';
import { createPiece, rotateMatrixCW } from './tetris-piece';

export class TetrisEngine {
  private readonly bag = new TetrisBag();
  private state: TetrisState;
  private lastClearedRows: number[] = [];

  constructor(initialType?: PieceType, nextType?: PieceType) {
    const first = initialType ?? this.bag.draw();
    const second = nextType ?? this.bag.draw();
    this.state = createTetrisState(first, second);
  }

  getState(): TetrisState {
    return this.state;
  }

  consumeClearedRows(): number[] {
    const rows = this.lastClearedRows;
    this.lastClearedRows = [];
    return rows;
  }

  getDropIntervalMs(): number {
    return Math.max(110, 760 - (this.state.level - 1) * 65);
  }

  togglePause(): void {
    if (!this.state.gameOver) {
      this.state.paused = !this.state.paused;
    }
  }

  reset(): void {
    this.bag.clear();
    const first = this.bag.draw();
    const second = this.bag.draw();
    this.state = createTetrisState(first, second);
  }

  move(dx: number, dy: number): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    if (!collides(this.state.board, this.state.active.matrix, this.state.active.x + dx, this.state.active.y + dy)) {
      this.state.active.x += dx;
      this.state.active.y += dy;
      return true;
    }
    return false;
  }

  rotate(): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    const rotated = rotateMatrixCW(this.state.active.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (!collides(this.state.board, rotated, this.state.active.x + kick, this.state.active.y)) {
        this.state.active.matrix = rotated;
        this.state.active.x += kick;
        this.state.active.rotation = ((this.state.active.rotation + 1) % 4) as 0 | 1 | 2 | 3;
        return true;
      }
    }
    return false;
  }

  getGhostY(): number {
    let ghostY = this.state.active.y;
    while (!collides(this.state.board, this.state.active.matrix, this.state.active.x, ghostY + 1)) {
      ghostY++;
    }
    return ghostY;
  }

  hardDrop(): number {
    if (this.state.gameOver || this.state.paused) return 0;
    const targetY = this.getGhostY();
    const dropped = targetY - this.state.active.y;
    this.state.active.y = targetY;
    this.state.score += dropped * 2;
    this.lockAndSpawn();
    return dropped;
  }

  tick(): void {
    if (this.state.gameOver || this.state.paused) return;
    if (!this.move(0, 1)) {
      this.lockAndSpawn();
    }
  }

  softDrop(): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    if (this.move(0, 1)) {
      this.state.score += 1;
      return true;
    }
    this.lockAndSpawn();
    return false;
  }

  addGarbageLines(count: number, holeCol?: number): boolean {
    const rowsToAdd = Math.min(BOARD_ROWS, Math.max(0, Math.floor(count)));
    if (rowsToAdd <= 0 || this.state.gameOver) return false;

    const topOverflow = this.state.board
      .slice(0, rowsToAdd)
      .some((row) => row.some((cell) => cell !== null));

    const hole =
      typeof holeCol === 'number' && Number.isFinite(holeCol)
        ? Math.max(0, Math.min(BOARD_COLS - 1, Math.floor(holeCol)))
        : Math.floor(Math.random() * BOARD_COLS);

    const nextBoard = this.state.board.slice(rowsToAdd);
    for (let i = 0; i < rowsToAdd; i++) {
      nextBoard.push(
        Array.from({ length: BOARD_COLS }, (_, col) => (col === hole ? null : GARBAGE_COLOR))
      );
    }
    this.state.board = nextBoard;

    const { active } = this.state;
    while (active.y > 0 && collides(this.state.board, active.matrix, active.x, active.y)) {
      active.y -= 1;
    }
    if (topOverflow || collides(this.state.board, active.matrix, active.x, active.y)) {
      this.state.gameOver = true;
    }
    return true;
  }

  private lockAndSpawn(): void {
    lockPiece(this.state.board, this.state.active);
    const { board, clearedRows } = clearFullRows(this.state.board);
    const cleared = clearedRows.length;
    this.state.board = board;
    if (cleared > 0) {
      this.lastClearedRows = clearedRows;
      this.state.lines += cleared;
      this.state.score += (LINE_POINTS[cleared] ?? 800) * this.state.level;
      this.state.level = Math.floor(this.state.lines / 10) + 1;
    }

    const nextActive = createPiece(this.state.nextType);
    this.state.active = nextActive;
    this.state.nextType = this.bag.draw();

    if (collides(this.state.board, nextActive.matrix, nextActive.x, nextActive.y)) {
      this.state.gameOver = true;
    }
  }
}
