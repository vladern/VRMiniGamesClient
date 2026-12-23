import { BOARD_ROWS } from '../../../domain/tetris.constants';

/** Rows per second squared: the stack drops with weight. */
const GRAVITY = 95;
const BOUNCE_S = 0.16;
const BOUNCE_ROWS = 0.09;

/** How many rows each row of the new board has come down after `cleared` burst. The first rows of the board are empty ones. */
export function rowDrops(cleared: readonly number[]): number[] {
  const kept = Array.from({ length: BOARD_ROWS }, (_, row) => row).filter((row) => !cleared.includes(row));
  const fresh = cleared.map(() => 0);
  return [...fresh, ...kept.map((old, i) => i + fresh.length - old)];
}

/** Rows a stack still has to fall `ageS` seconds after the burst, with a small bounce when it lands. */
export function fallLeft(drop: number, ageS: number): number {
  if (drop <= 0) return 0;
  const landsS = Math.sqrt((2 * drop) / GRAVITY);
  if (ageS < landsS) return drop - (GRAVITY * ageS * ageS) / 2;
  const t = (ageS - landsS) / BOUNCE_S;
  return t >= 1 ? 0 : Math.sin(t * Math.PI) * BOUNCE_ROWS * Math.min(2, drop);
}
