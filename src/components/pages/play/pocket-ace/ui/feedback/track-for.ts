import type { PocketAceState } from '../../domain/pocket-ace.types';
import type { PocketAceTrack } from '../../domain/ports/pocket-ace-audio.port';

const SECTOR_TRACK: readonly PocketAceTrack[] = ['sector-1', 'sector-2', 'sector-3'];

/** Song for this moment, and the one that will probably come after it. */
export function trackFor({ status, sector, boss, mode }: PocketAceState): { now: PocketAceTrack; next?: PocketAceTrack } {
  if (status === 'menu' || status === 'gameover') return { now: 'dome', next: 'sector-1' };
  if (status === 'victory') return { now: 'victory' };
  if (boss) return { now: 'boss', next: SECTOR_TRACK[sector + 1] ?? 'victory' };
  return { now: SECTOR_TRACK[sector], next: mode === 'arcade' ? SECTOR_TRACK[(sector + 1) % SECTOR_TRACK.length] : 'boss' };
}

/** How hot the fight is, from 0 to 1. */
export function fightLevel({ status, enemies, boss, overdriveS, lasers }: PocketAceState): number {
  if (status === 'victory') return 1;
  if (status !== 'playing') return 0;
  const main = boss && enemies.find(({ kind }) => kind === boss);
  if (main) return main.hp < main.maxHp / 2 ? 1 : 0.6;
  const crowd = enemies.filter(({ kind }) => kind !== 'mine').length / 7;
  return Math.min(1, crowd + (lasers.length > 0 ? 0.2 : 0) + (overdriveS > 0 ? 0.4 : 0));
}
