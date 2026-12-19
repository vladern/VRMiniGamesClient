import type { PocketAceState } from '../../../domain/pocket-ace.types';
import { ENEMY_COLOR } from '../pocket-ace-palette.constants';

const SECTOR_TINT = ['#3a5bff', '#8a3dff', '#ff2f6d'] as const;
const VICTORY_TINT = '#ffc93d';

/** Light of the dome: each sector has its own, and a boss brings its color with it. */
export function domeTint({ status, sector, boss, enemies }: PocketAceState): string {
  if (status === 'victory') return VICTORY_TINT;
  const isBossHere = boss !== null && enemies.some(({ kind }) => kind === boss);
  return isBossHere ? ENEMY_COLOR[boss] : SECTOR_TINT[sector % SECTOR_TINT.length];
}
