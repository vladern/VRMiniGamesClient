import type { BulletLaunch, EnemyAction } from './bullet-patterns.types';

/** An action where the enemy only fires `bullets`, or does nothing without them. */
export function act(bullets: BulletLaunch[] = [], rest: Partial<EnemyAction> = {}): EnemyAction {
  return { bullets, spawns: [], isSpent: false, isLaserOn: false, ...rest };
}
