import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { PocketAceEnemy } from '../../pocket-ace.types';
import { fan, ring } from '../bullet-patterns';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { aimSweep, stepSweep } from '../lasers';
import { countdown } from './countdown';

const DEG = Math.PI / 180;
const SWEEP_S = 6;
const VOLLEY_EVERY_S = 1.2;

/** Spins inside a cage of lasers, where nothing hurts it; its core is bare only while it stands still. */
export function stepPrism(enemy: PocketAceEnemy, { ship, rng }: EnemyView, dt: number): EnemyAction {
  const isRaging = enemy.hp < enemy.maxHp / 2;
  if (enemy.laser) {
    const isLaserOn = stepSweep(enemy, SWEEP_S, dt);
    enemy.isShielded = enemy.laser !== null;
    return act(isLaserOn && isRaging ? ring(enemy.pos, ship, 14, 0.8, enemy.spin, 0.04) : [], { isLaserOn });
  }
  if (countdown(enemy, 'fireS', ENEMY_STATS.prism.fireEveryS, dt)) {
    enemy.laser = aimSweep(enemy.pos, ship, isRaging ? 4 : 3, 30, rng);
    enemy.isShielded = true;
    return act();
  }
  if (!countdown(enemy, 'callS', VOLLEY_EVERY_S, dt)) return act();
  return act(fan(enemy.pos, ship, isRaging ? 7 : 5, 55 * DEG, 1.15, 0.032));
}
