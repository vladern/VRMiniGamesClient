import type { AblastEnemy, AblastEnemyType } from '../../domain/ablast.types';
import type { EnemyLook, ExplosionRings } from './ablast-visuals.types';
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

/** Two expanding rings per explosion; `t` is age / maxAge clamped to [0, 1]. */
export function explosionRings(age: number, maxAge: number, scale: number): ExplosionRings {
  const t = maxAge > 0 ? Math.min(1, Math.max(0, age / maxAge)) : 1;
  const ease = 1 - (1 - t) * (1 - t);
  return {
    core: {
      radiusInner: round(0.22 + ease * scale * 0.85),
      radiusOuter: round(0.32 + ease * scale * 1.05),
      opacity: round(1 - t),
    },
    shock: {
      radiusInner: round(0.3 + ease * scale * 1.6),
      radiusOuter: round(0.38 + ease * scale * 1.75),
      opacity: round(Math.max(0, 1 - t * 1.6)),
    },
  };
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}
