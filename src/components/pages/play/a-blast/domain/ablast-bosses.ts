import type { AblastBossSpec } from './ablast-bosses.types';
import type { AblastEnemyType } from './ablast.types';
import { BOSSES } from './ablast-bosses.constants';

export function bossSpec(type: AblastEnemyType): AblastBossSpec | null {
  return (BOSSES as Partial<Record<AblastEnemyType, AblastBossSpec>>)[type] ?? null;
}

/** 0-based phase for an HP fraction. */
export function bossPhase(spec: AblastBossSpec, hpFraction: number): number {
  return spec.thresholds.filter((t) => hpFraction <= t).length;
}

export function isBossType(type: AblastEnemyType): boolean {
  return bossSpec(type) !== null;
}
