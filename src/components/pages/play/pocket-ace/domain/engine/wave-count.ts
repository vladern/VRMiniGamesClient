import { BOSS_TARGET_S, POINTS_CLEAN_WAVE, POINTS_PER_SECOND_LEFT } from '../pocket-ace.constants';
import type { PocketAceState } from '../pocket-ace.types';

/** Pays the bonuses of a finished wave and writes its count of points. */
export function countWave(s: PocketAceState): string {
  const fast = s.boss ? Math.max(0, Math.floor(BOSS_TARGET_S[s.boss] - s.waveS)) * POINTS_PER_SECOND_LEFT : 0;
  const clean = s.waveDamaged ? 0 : POINTS_CLEAN_WAVE;
  s.score += fast + clean;
  const lines = [`+${s.score - s.waveStartScore}`];
  if (clean) lines.push(`NO DAMAGE +${clean}`);
  if (fast) lines.push(`FAST +${fast}`);
  if (s.waveGrazes > 0) lines.push(`GRAZES ${s.waveGrazes}`);
  return lines.join('\n');
}
