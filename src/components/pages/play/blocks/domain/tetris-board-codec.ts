import type { ActivePiece } from './tetris.types';
import { BOARD_COLS, BOARD_ROWS, CODE_TO_COLOR, COLOR_TO_CODE, GARBAGE_COLOR } from './tetris.constants';
import { createEmptyBoard } from './tetris-board';

export function serializeBoard(board: (string | null)[][], active?: ActivePiece): string {
  const overlay = active ? board.map((row) => [...row]) : board;
  if (active) {
    for (let r = 0; r < active.matrix.length; r++) {
      for (let c = 0; c < active.matrix[r].length; c++) {
        if (!active.matrix[r][c]) continue;
        const by = active.y + r;
        const bx = active.x + c;
        if (by >= 0 && by < BOARD_ROWS && bx >= 0 && bx < BOARD_COLS) {
          overlay[by][bx] = active.color;
        }
      }
    }
  }
  return overlay
    .map((row) => row.map((cell) => (cell ? COLOR_TO_CODE[cell] ?? 'G' : '.')).join(''))
    .join('');
}

export function deserializeBoard(encoded: string): (string | null)[][] {
  const board = createEmptyBoard();
  if (typeof encoded !== 'string' || encoded.length === 0) return board;
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const ch = encoded[r * BOARD_COLS + c];
      board[r][c] = ch && ch !== '.' ? CODE_TO_COLOR[ch] ?? GARBAGE_COLOR : null;
    }
  }
  return board;
}
