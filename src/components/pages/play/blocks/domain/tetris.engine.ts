import type { PieceType, TetrisState } from './tetris.types';
import {
  ALL_TYPES,
  BOARD_COLS,
  BOARD_ROWS, GARBAGE_COLOR,
  LINE_POINTS
} from './tetris.constants';
import { createPiece, rotateMatrixCW } from './tetris-piece';
import { createEmptyBoard } from './tetris-board';

export class TetrisEngine {
  private bag: PieceType[] = [];
  private state: TetrisState;
  private lastClearedRows: number[] = [];

  constructor(initialType?: PieceType, nextType?: PieceType) {
    const first = initialType ?? this.drawFromBag();
    const second = nextType ?? this.drawFromBag();
    this.state = {
      board: createEmptyBoard(),
      active: createPiece(first),
      nextType: second,
      score: 0,
      lines: 0,
      level: 1,
      gameOver: false,
      paused: false,
    };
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
    this.bag = [];
    const first = this.drawFromBag();
    const second = this.drawFromBag();
    this.state = {
      board: createEmptyBoard(),
      active: createPiece(first),
      nextType: second,
      score: 0,
      lines: 0,
      level: 1,
      gameOver: false,
      paused: false,
    };
  }

  move(dx: number, dy: number): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    if (!this.collides(this.state.active.matrix, this.state.active.x + dx, this.state.active.y + dy)) {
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
      if (!this.collides(rotated, this.state.active.x + kick, this.state.active.y)) {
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
    while (!this.collides(this.state.active.matrix, this.state.active.x, ghostY + 1)) {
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
    while (active.y > 0 && this.collides(active.matrix, active.x, active.y)) {
      active.y -= 1;
    }
    if (topOverflow || this.collides(active.matrix, active.x, active.y)) {
      this.state.gameOver = true;
    }
    return true;
  }

  private lockAndSpawn(): void {
    const { active, board } = this.state;
    for (let r = 0; r < active.matrix.length; r++) {
      for (let c = 0; c < active.matrix[r].length; c++) {
        if (active.matrix[r][c]) {
          const by = active.y + r;
          const bx = active.x + c;
          if (by >= 0 && by < BOARD_ROWS && bx >= 0 && bx < BOARD_COLS) {
            board[by][bx] = active.color;
          }
        }
      }
    }

    const cleared = this.clearFullRows();
    if (cleared > 0) {
      this.state.lines += cleared;
      this.state.score += (LINE_POINTS[cleared] ?? 800) * this.state.level;
      this.state.level = Math.floor(this.state.lines / 10) + 1;
    }

    const nextActive = createPiece(this.state.nextType);
    this.state.active = nextActive;
    this.state.nextType = this.drawFromBag();

    if (this.collides(nextActive.matrix, nextActive.x, nextActive.y)) {
      this.state.gameOver = true;
    }
  }

  private clearFullRows(): number {
    const clearedIndices: number[] = [];
    const remaining: (string | null)[][] = [];
    for (let r = 0; r < this.state.board.length; r++) {
      const row = this.state.board[r];
      if (row.some((cell) => cell === null)) {
        remaining.push(row);
      } else {
        clearedIndices.push(r);
      }
    }
    const cleared = clearedIndices.length;
    if (cleared > 0) {
      this.lastClearedRows = clearedIndices;
    }
    while (remaining.length < BOARD_ROWS) {
      remaining.unshift(Array<string | null>(BOARD_COLS).fill(null));
    }
    this.state.board = remaining;
    return cleared;
  }

  private collides(matrix: number[][], offsetX: number, offsetY: number): boolean {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const x = offsetX + c;
        const y = offsetY + r;
        if (x < 0 || x >= BOARD_COLS || y >= BOARD_ROWS) {
          return true;
        }
        if (y >= 0 && this.state.board[y][x] !== null) {
          return true;
        }
      }
    }
    return false;
  }

  private drawFromBag(): PieceType {
    if (this.bag.length === 0) {
      this.bag = [...ALL_TYPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }
}
