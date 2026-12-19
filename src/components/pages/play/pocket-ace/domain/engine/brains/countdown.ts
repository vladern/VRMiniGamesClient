import type { PocketAceEnemy } from '../../pocket-ace.types';

/** Runs one of the clocks of an enemy. True when it ends, and then it starts again from `everyS`. */
export function countdown(enemy: PocketAceEnemy, clock: 'fireS' | 'callS', everyS: number, dt: number): boolean {
  enemy[clock] -= dt;
  if (enemy[clock] > 0) return false;
  enemy[clock] = everyS;
  return true;
}
