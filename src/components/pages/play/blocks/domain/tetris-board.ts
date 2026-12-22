import type { ActivePiece } from './tetris.types';
import { BOARD_COLS, BOARD_ROWS } from './tetris.constants';

/** Crystals the rival gets for clearing several rows at once. */
export function crystalsFor(linesCleared: number): number {
  if (linesCleared < 2) return 0;
  return linesCleared === 2 ? 2 : 4;
}

/** Row where a single block dropped in this column comes to rest, or -1 when the column is full. */
export function landingRow(board: (string | null)[][], col: number): number {
  const top = board.findIndex((row) => row[col] !== null);
  return (top === -1 ? BOARD_ROWS : top) - 1;
}

export function createEmptyBoard(): (string | null)[][] {
  return Array.from({ length: BOARD_ROWS }, () => Array<string | null>(BOARD_COLS).fill(null));
}

/** True when the piece would leave the board or overlap a locked cell. */
export function collides(board: (string | null)[][], matrix: number[][], offsetX: number, offsetY: number): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const x = offsetX + c;
      const y = offsetY + r;
      if (x < 0 || x >= BOARD_COLS || y >= BOARD_ROWS) {
        return true;
      }
      if (y >= 0 && board[y][x] !== null) {
        return true;
      }
    }
  }
  return false;
}

/** Writes the piece into the board. */
export function lockPiece(board: (string | null)[][], active: ActivePiece): void {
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
}

export function fullRows(board: (string | null)[][]): number[] {
  return board.flatMap((row, r) => (row.every((cell) => cell !== null) ? [r] : []));
}

/** Share of the height that the stack takes, from 0 to 1. */
export function fullness(board: (string | null)[][]): number {
  const top = board.findIndex((row) => row.some(Boolean));
  return top === -1 ? 0 : (BOARD_ROWS - top) / BOARD_ROWS;
}

/** The board without those rows, refilled from the top. */
export function removeRows(board: (string | null)[][], rows: readonly number[]): (string | null)[][] {
  const empty = rows.map(() => Array<string | null>(BOARD_COLS).fill(null));
  return [...empty, ...board.filter((_, r) => !rows.includes(r))];
}
