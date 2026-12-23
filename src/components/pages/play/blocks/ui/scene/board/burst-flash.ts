import { BOARD_COLS } from '../../../domain/tetris.constants';

const WAVE_S = 0.2;
const RISE_S = 0.12;

/** White of a cube in a full row before it bursts: a wave that runs from the middle to the sides and then beats. */
export function burstFlash(col: number, ageS: number): number {
  const far = Math.abs(col - (BOARD_COLS - 1) / 2) / (BOARD_COLS / 2);
  const t = (ageS - far * WAVE_S) / RISE_S;
  if (t <= 0) return 0;
  return t < 1 ? t : 0.86 + 0.14 * Math.cos((t - 1) * 5);
}
