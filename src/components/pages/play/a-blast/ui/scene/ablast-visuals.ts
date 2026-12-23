import type { AblastEnemy, AblastEnemyType } from '../../domain/ablast.types';
import type { EnemyLook } from './ablast-visuals.types';
import { ABLAST_NEON, LOOKS } from './ablast-visuals.constants';

export function enemyLook(type: AblastEnemyType): EnemyLook {
  return LOOKS[type] ?? LOOKS.scout;
}

/** Halo ring material around a drone: white on hit, red while charging, otherwise a faint type accent. */
export function enemyHaloMaterial(enemy: Pick<AblastEnemy, 'type' | 'hitFlash' | 'isCharging'>): string {
  const color = enemy.hitFlash > 0 ? '#ffffff' : enemy.isCharging ? ABLAST_NEON.danger : enemyLook(enemy.type).accent;
  const opacity = enemy.hitFlash > 0 ? 0.95 : enemy.isCharging ? 0.9 : 0.35;
  return `color: ${color}; emissive: ${color}; emissiveIntensity: 1; shader: flat; side: double; transparent: true; opacity: ${opacity}; depthWrite: false`;
}
