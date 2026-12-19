import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { PocketAceEnemy } from '../../pocket-ace.types';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { aimSweep, stepSweep } from '../lasers';
import { countdown } from './countdown';

const SWEEP_S = 7;
const DEG_PER_S = 25;

/** Two lasers, one from each end, that sweep the room. It rests between sweeps. */
export function stepScissor(enemy: PocketAceEnemy, { ship, rng }: EnemyView, dt: number): EnemyAction {
  if (enemy.laser) return act([], { isLaserOn: stepSweep(enemy, SWEEP_S, dt) });
  if (countdown(enemy, 'fireS', ENEMY_STATS.scissor.fireEveryS, dt)) enemy.laser = aimSweep(enemy.pos, ship, 2, DEG_PER_S, rng);
  return act();
}
