import { bossSpec } from '../domain/ablast-bosses';
import type { AblastEnemy } from '../domain/ablast.types';
import type { BossStatus } from './boss-status.types';

/** The boss on screen, for the health bars. */
export function bossStatus(enemies: readonly AblastEnemy[]): BossStatus | null {
  for (const enemy of enemies) {
    const spec = bossSpec(enemy.type);
    if (!spec) continue;
    return {
      name: spec.name,
      health: Math.max(0, enemy.hp / enemy.maxHp),
      marks: spec.thresholds,
      shielded: Boolean(enemy.invulnerable),
      tip: enemy.invulnerable ? spec.closedTip : 'OPEN: FIRE!',
    };
  }
  return null;
}
