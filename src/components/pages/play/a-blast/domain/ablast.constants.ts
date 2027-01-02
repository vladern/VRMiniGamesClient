import type { AblastEnemyType } from './ablast.types';

export const ENEMY_CFG: Record<AblastEnemyType, { hp: number; points: number; interval: number; radius: number; color: string }> = {
  scout: { hp: 1, points: 100, interval: 3.4, radius: 0.58, color: '#ffb911' },
  striker: { hp: 2, points: 200, interval: 3, radius: 0.62, color: '#ff2e97' },
  heavy: { hp: 5, points: 400, interval: 2.6, radius: 0.7, color: '#ff5400' },
  diver: { hp: 1, points: 250, interval: 3, radius: 0.5, color: '#ff2a55' },
  node: { hp: 5, points: 150, interval: 99, radius: 0.42, color: '#9b5de5' },
  hopper: { hp: 1, points: 120, interval: 0.8, radius: 0.45, color: '#ff7a1a' },
  weaver: { hp: 2, points: 200, interval: 0.9, radius: 0.45, color: '#24a0ff' },
  bomb: { hp: 1, points: 150, interval: 1.6, radius: 0.5, color: '#ff2a2a' },
  spitter: { hp: 2, points: 200, interval: 1.5, radius: 0.45, color: '#dff4ff' },
  nurse: { hp: 2, points: 250, interval: 6, radius: 0.45, color: '#3dff7a' },
  web: { hp: 3, points: 50, interval: 99, radius: 0.65, color: '#bfeaff' },
  brute: { hp: 90, points: 2000, interval: 2, radius: 1, color: '#ff7a1a' },
  warden: { hp: 140, points: 4000, interval: 2, radius: 1.1, color: '#7b61ff' },
  hive: { hp: 220, points: 8000, interval: 2, radius: 1.25, color: '#ff2e97' },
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

/** A bomb takes whatever is this close to it, and this much life from a boss. */
export const BOMB_REACH = 2.6;
export const BOMB_BOSS_DAMAGE = 12;
/** Seconds that a bomb leaves the armor of its mother open. */
export const BOMB_OPEN_S = 2;

/** How long a web holds a gun. With two, the other one can shoot it free. */
export const GLUE_S = 3;
export const GLUE_SINGLE_S = 1.5;

/** The deflector: energy that every block takes, and damage and speed of a returned shot. */
export const DEFLECT_COST = 1 / 7;
export const DEFLECT_DAMAGE = 2;
export const DEFLECT_SPEED = 24;
export const DEFLECTOR_REFILL_PER_S = 0.2;
/** Energy needed to raise it, so an empty one doesn't flicker. */
export const DEFLECTOR_MIN_ENERGY = 0.28;
