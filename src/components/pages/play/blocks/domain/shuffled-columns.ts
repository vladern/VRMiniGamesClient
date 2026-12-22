import { BOARD_COLS } from './tetris.constants';

/** Every column of the board once, in random order. */
export function shuffledColumns(): number[] {
  const columns = Array.from({ length: BOARD_COLS }, (_, col) => col);
  for (let i = columns.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [columns[i], columns[j]] = [columns[j], columns[i]];
  }
  return columns;
}
