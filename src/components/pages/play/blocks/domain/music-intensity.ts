import { fullness } from './tetris-board';

/** How full the music sounds: it grows with the levels and with the stack, and calms down when rows burst. */
export function musicIntensity(level: number, board: (string | null)[][]): number {
  return Math.min(1, Math.min(0.6, (level - 1) * 0.1) + fullness(board) * 0.95);
}
