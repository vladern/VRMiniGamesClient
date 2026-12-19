import type { AblastTrack } from '../../domain/ports/music-player.port';
import type { AblastEnemyType, AblastState } from '../../domain/ablast.types';

export function bossTrack(type: AblastEnemyType): AblastTrack {
  return type === 'hive' ? 'final' : 'boss';
}

/** 0..1: how busy the fight is; drives the volume of the music's second layer. */
export function musicIntensity(s: Pick<AblastState, 'enemies' | 'health' | 'maxHealth'>): number {
  const boss = s.enemies.find((e) => e.maxHp >= 50);
  // Boss fights start at half and peak in the last phase.
  if (boss) return Math.min(1, 0.5 + 0.25 * (boss.bossPhase ?? 0));
  const crowd = Math.min(1, s.enemies.length / 5);
  const danger = s.health <= s.maxHealth * 0.3 && s.enemies.length > 0 ? 0.3 : 0;
  return Math.min(1, crowd + danger);
}
