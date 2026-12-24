import { BOMB_MIN_MULTIPLIER, OVERDRIVE_CHARGES } from '../../domain/pocket-ace.constants';
import type { EnemyKind, PocketAceState } from '../../domain/pocket-ace.types';

/** How to deal with each enemy, the first time the campaign brings it. */
const ENEMY_HINT: Partial<Record<EnemyKind, string>> = {
  scissor: 'LEAVE THE THIN LINE\nBEFORE IT LIGHTS UP',
  sower: 'SHOOT THE MINES OR\nSTAY AWAY FROM THEM',
  warden: 'SHOOT IT WHEN\nITS SHIELD OPENS',
  hive: 'BREAK THE PODS\nTO STOP THE SWARM',
  prism: 'SHOOT IT WHEN\nIT STOPS SPINNING',
  reactor: 'BREAK THE ARMOR\nBEFORE THE CORE',
};
/** Seconds of the wave a hint about an enemy lasts. */
const ENEMY_HINT_S = 6;
/** First campaign wave with each enemy. */
const FIRST_WAVE: Partial<Record<number, EnemyKind>> = { 4: 'hive', 5: 'scissor', 7: 'sower', 9: 'prism', 10: 'warden', 14: 'reactor' };

/**
 * The tutorial: one short hint at a time on the LED wall, inside the first waves and never again.
 * `specialKey` is what fires the special attack on this device.
 */
export function hintFor(state: PocketAceState, specialKey: string): string {
  const { mode, wave, waveS, charges, multiplier, grazes, status } = state;
  if (status !== 'playing') return '';
  if (mode === 'arcade') return wave < 3 && multiplier === BOMB_MIN_MULTIPLIER ? `${specialKey}:\nBOMB` : '';
  if (charges >= OVERDRIVE_CHARGES && wave < 6) return `${specialKey}:\nOVERDRIVE`;
  if (wave === 0) return waveS < 5 ? 'POINT THE SHIP AT THEM\nIT FIRES BY ITSELF' : 'DODGE THE SPARKS\nAT THE LAST MOMENT';
  if (wave === 1) return waveS < 6 ? 'ONLY THE RED CORE\nCAN BE HIT' : 'PICK UP THE\nYELLOW CHARGES';
  if (wave === 2 && grazes < 3) return 'LET BULLETS PASS CLOSE\nFOR EXTRA POINTS';
  const kind = FIRST_WAVE[wave];
  return kind && waveS < ENEMY_HINT_S ? (ENEMY_HINT[kind] ?? '') : '';
}
