import type { StripData } from '../../../../shared/vr-menu/vr-menu.types';
import type { TetrisState } from '../domain/tetris.types';

/** The strip of data of the headset. The bar is the room left over the pile. */
export function blocksStrip({ board, level, score }: Pick<TetrisState, 'board' | 'level' | 'score'>): StripData {
  const free = board.findIndex((row) => row.some((cell) => cell !== null));
  return { left: `LEVEL ${level}`, score: String(score), right: 'SPACE', fill: free < 0 ? 1 : free / board.length };
}
