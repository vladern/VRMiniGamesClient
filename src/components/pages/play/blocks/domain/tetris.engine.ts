import { TetrisBag } from './tetris-bag';
import { clearFullRows, collides, landingRow, lockPiece } from './tetris-board';
import { shuffledColumns } from './shuffled-columns';
import { createTetrisState } from './tetris-state';
import type { PieceType, TetrisState } from './tetris.types';
import { CRYSTAL_COLOR, LINE_POINTS } from './tetris.constants';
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

  getLandingY(): number {
    let landingY = this.state.active.y;
    while (!collides(this.state.board, this.state.active.matrix, this.state.active.x, landingY + 1)) {
      landingY++;
    }
    return landingY;
  }

  hardDrop(): number {
    if (this.state.gameOver || this.state.paused) return 0;
    const targetY = this.getLandingY();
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

  /**
   * Drops loose crystals on top of the stack, each in a different column.
   * They never complete a row, so the attack cannot help whoever receives it.
   */
  addCrystals(count: number, columns: readonly number[] = shuffledColumns()): boolean {
    if (count <= 0 || this.state.gameOver) return false;
    const { board, active } = this.state;
    let left = Math.floor(count);
    for (const col of columns) {
      if (left === 0) break;
      const row = landingRow(board, col);
      if (row < 0 || board[row].filter((cell) => cell === null).length === 1) continue;
      board[row][col] = CRYSTAL_COLOR;
      left -= 1;
    }
    while (active.y > 0 && collides(board, active.matrix, active.x, active.y)) active.y -= 1;
    if (collides(board, active.matrix, active.x, active.y)) this.state.gameOver = true;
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
      this.state.score += LINE_POINTS[cleared] * this.state.level;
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
