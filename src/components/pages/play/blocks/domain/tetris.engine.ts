import { TetrisBag } from './tetris-bag';
import { levelOf } from './fall-pattern';
import { collides, fullRows, landingRow, lockPiece, removeRows } from './tetris-board';
import { shuffledColumns } from './shuffled-columns';
import { createTetrisState } from './tetris-state';
import type { PieceType, TetrisState } from './tetris.types';
import { CRYSTAL_COLOR, LINE_POINTS } from './tetris.constants';
import { createPiece, rotateMatrixCCW, rotateMatrixCW } from './tetris-piece';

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

  /** False while paused, over, or waiting for the full rows to burst. */
  get hasPiece(): boolean {
    const { gameOver, paused, clearing } = this.state;
    return !gameOver && !paused && clearing.length === 0;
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
    if (!this.hasPiece) return false;
    if (!collides(this.state.board, this.state.active.matrix, this.state.active.x + dx, this.state.active.y + dy)) {
      this.state.active.x += dx;
      this.state.active.y += dy;
      return true;
    }
    return false;
  }

  rotate(turn: 1 | -1 = 1): boolean {
    if (!this.hasPiece) return false;
    const { matrix } = this.state.active;
    const rotated = turn === 1 ? rotateMatrixCW(matrix) : rotateMatrixCCW(matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (!collides(this.state.board, rotated, this.state.active.x + kick, this.state.active.y)) {
        this.state.active.matrix = rotated;
        this.state.active.x += kick;
        this.state.active.rotation = ((this.state.active.rotation + turn + 4) % 4) as 0 | 1 | 2 | 3;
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

  /** `bonus` is extra points for the release. */
  hardDrop(bonus = 0): number {
    if (!this.hasPiece) return 0;
    const targetY = this.getLandingY();
    const dropped = targetY - this.state.active.y;
    this.state.active.y = targetY;
    this.state.score += dropped * 2 + bonus;
    this.lockAndSpawn();
    return dropped;
  }

  /** One fall: the full rows burst, or the piece goes down a row or locks. */
  tick(): void {
    if (this.state.clearing.length > 0 && !this.state.paused) return this.burstRows();
    if (!this.hasPiece) return;
    if (!this.move(0, 1)) {
      this.lockAndSpawn();
    }
  }

  softDrop(): boolean {
    if (!this.hasPiece) return false;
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
    // The piece of a burst is already part of the board.
    if (this.state.clearing.length > 0) return true;
    while (active.y > 0 && collides(board, active.matrix, active.x, active.y)) active.y -= 1;
    if (collides(board, active.matrix, active.x, active.y)) this.state.gameOver = true;
    return true;
  }

  private lockAndSpawn(): void {
    lockPiece(this.state.board, this.state.active);
    this.state.clearing = fullRows(this.state.board);
    if (this.state.clearing.length === 0) this.spawn();
  }

  private burstRows(): void {
    const { clearing, board, level } = this.state;
    this.state.board = removeRows(board, clearing);
    this.state.clearing = [];
    this.lastClearedRows = clearing;
    this.state.lines += clearing.length;
    this.state.score += LINE_POINTS[clearing.length] * level;
    this.state.level = levelOf(this.state.lines);
    this.spawn();
  }

  private spawn(): void {
    const piece = createPiece(this.state.nextType);
    this.state.active = piece;
    this.state.nextType = this.bag.draw();
    if (collides(this.state.board, piece.matrix, piece.x, piece.y)) this.state.gameOver = true;
  }
}
