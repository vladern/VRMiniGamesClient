import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { PocketAceEnemy } from '../../pocket-ace.types';
import { fan, ring } from '../bullet-patterns';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { countdown } from './countdown';

const DEG = Math.PI / 180;
/** From this pace on the Bloom adds a second, tighter ring. */
const DOUBLE_RING_PACE = 1.1;

/** Rings of bullets that turn a little each time. */
export function stepBloom(enemy: PocketAceEnemy, { ship, pace }: EnemyView, dt: number): EnemyAction {
  if (!countdown(enemy, 'fireS', ENEMY_STATS.bloom.fireEveryS, dt)) return act();
  enemy.spin += 11 * DEG;
  const outer = ring(enemy.pos, ship, 8, 0.9, enemy.spin, 0.035);
  return act(pace < DOUBLE_RING_PACE ? outer : [...outer, ...ring(enemy.pos, ship, 8, 0.9, -enemy.spin, 0.035, 0.1)]);
}

/** Five bullets aimed at the ship. */
export function stepFan(enemy: PocketAceEnemy, { ship }: EnemyView, dt: number): EnemyAction {
  if (!countdown(enemy, 'fireS', ENEMY_STATS.fan.fireEveryS, dt)) return act();
  return act(fan(enemy.pos, ship, 5, 48 * DEG, 1.2, 0.03));
}
