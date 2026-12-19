import { BOARD_COLS, BOARD_ROWS } from './tetris.constants';

export function calculateGarbageToSend(linesCleared: number): number {
  if (linesCleared <= 1) return 0;
  if (linesCleared === 2) return 1;
  if (linesCleared === 3) return 2;
  return 4;
}

export function createEmptyBoard(): (string | null)[][] {
  return Array.from({ length: BOARD_ROWS }, () => Array<string | null>(BOARD_COLS).fill(null));
}
