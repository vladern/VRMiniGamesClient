import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { PocketAceEnemy } from '../../pocket-ace.types';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { countdown } from './countdown';
import { spiral } from './spiral';

const OPEN_S = 3.2;

/** It must open its shield to fire its double spiral: the moment to hit it. */
export function stepWarden(enemy: PocketAceEnemy, view: EnemyView, dt: number): EnemyAction {
  if (enemy.burstS > 0) {
    enemy.burstS -= dt;
    enemy.isShielded = enemy.burstS <= 0;
    return act(spiral(enemy, view, dt));
  }
  enemy.isShielded = true;
  if (countdown(enemy, 'fireS', ENEMY_STATS.warden.fireEveryS, dt)) enemy.burstS = OPEN_S;
  return act();
}
