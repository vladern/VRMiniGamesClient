import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { PocketAceEnemy } from '../../pocket-ace.types';
import { ring } from '../bullet-patterns';
import type { BulletLaunch, EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { aimSweep, stepSweep } from '../lasers';
import { countdown } from './countdown';
import { spiral } from './spiral';

const DEG = Math.PI / 180;
const SPIRAL_S = 3;
const REST_S = 1.8;
const SWEEP_S = 6;

/** The last boss: rings behind its plates, then spirals, and lasers on top when it is nearly beaten. */
export function stepReactor(enemy: PocketAceEnemy, view: EnemyView, dt: number): EnemyAction {
  enemy.isShielded = view.parts.length > 0;
  if (enemy.isShielded) return act(rings(enemy, view, dt));
  if (enemy.hp > enemy.maxHp / 2) return act(spirals(enemy, view, dt));
  const isLaserOn = stepSweep(enemy, SWEEP_S, dt);
  enemy.laser ??= aimSweep(enemy.pos, view.ship, 2, 28, view.rng);
  return act(rings(enemy, view, dt * 0.8), { isLaserOn });
}

/** A wide ring and a tight one, turning against each other. */
function rings(enemy: PocketAceEnemy, { ship }: EnemyView, dt: number): BulletLaunch[] {
  if (!countdown(enemy, 'fireS', ENEMY_STATS.reactor.fireEveryS, dt)) return [];
  enemy.spin += 9 * DEG;
  return [...ring(enemy.pos, ship, 14, 0.85, enemy.spin, 0.04), ...ring(enemy.pos, ship, 5, 0.85, -enemy.spin, 0.035, 0.2)];
}

function spirals(enemy: PocketAceEnemy, view: EnemyView, dt: number): BulletLaunch[] {
  if (enemy.burstS > 0) {
    enemy.burstS -= dt;
    return spiral(enemy, view, dt);
  }
  if (countdown(enemy, 'fireS', REST_S, dt)) enemy.burstS = SPIRAL_S;
  return [];
}
