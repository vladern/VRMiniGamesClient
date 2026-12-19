import type { AblastEnemyType } from './ablast.types';

export const ENEMY_CFG: Record<AblastEnemyType, { hp: number; points: number; interval: number; radius: number; color: string }> = {
  scout: { hp: 1, points: 100, interval: 3.4, radius: 0.58, color: '#ffb911' },
  striker: { hp: 2, points: 200, interval: 3, radius: 0.62, color: '#ff2e97' },
  heavy: { hp: 5, points: 400, interval: 2.6, radius: 0.7, color: '#ff5400' },
  diver: { hp: 1, points: 250, interval: 3, radius: 0.5, color: '#ff2a55' },
  node: { hp: 5, points: 150, interval: 99, radius: 0.42, color: '#9b5de5' },
  brute: { hp: 90, points: 2000, interval: 2, radius: 1, color: '#ff7a1a' },
  warden: { hp: 140, points: 4000, interval: 2, radius: 1.1, color: '#7b61ff' },
  hive: { hp: 240, points: 8000, interval: 2, radius: 1.25, color: '#ff2e97' },
};

/** Arrival order across the front arc (0 = far left, 1 = far right): centre first, then alternating sides. */
export const LANES = [0.5, 0.32, 0.68, 0.18, 0.82, 0.42, 0.58, 0.06, 0.94];

export const FIREWORK_COLORS = ['#00f5d4', '#ffb703', '#ff2e97', '#9b5de5', '#e9feff'];
export const MAX_SHIELD = 8;
export const HIT_GRACE_S = 0.7;
export const DIVE_SPEED = 6.5;
export const SLOW_MOTION = 0.3;
export const FINALE_S = 3.6;
export const SUPPLY_EVERY_S = 13;

/** Pause between waves: banner shows, nothing spawns. */
export const BREATHER_S = 1.5;

/** Pause between sectors: long enough for the jump to the next scenery. */
export const SECTOR_BREATHER_S = 5.5;

export const PICKUP_TTL_S = 8;
export const PICKUP_SPEED = 1.1;
export const PICKUP_HOVER_DIST = 3.2;
