import type { EnemyKind, EnemyStats, Vec3 } from './pocket-ace.types';

/** Radius of the ship's core: the only part that can be hit. */
export const HITBOX_R = 0.012;
/** A bullet passing this close to the core, without touching it, is a graze. */
export const GRAZE_R = 0.045;
/** Bullets hit with only part of their drawn size, so a near miss never feels like a hit. */
export const BULLET_HIT_SCALE = 0.7;

export const START_SHIELDS = 3;
export const INVULNERABLE_S = 1.5;
/** Bullets this close to the ship vanish when it is hit, so one hit never chains into another. */
export const HIT_CLEAR_R = 0.5;

export const SHOT_EVERY_S = 1 / 8;
export const SHOT_SPEED = 8;
export const SHOT_LIFE_S = 0.8;
export const SHOT_DAMAGE = 1;

export const OVERDRIVE_CHARGES = 4;
export const OVERDRIVE_S = 3;
export const OVERDRIVE_DPS = 40;
export const OVERDRIVE_LENGTH = 6;
export const OVERDRIVE_WIDTH = 0.06;

export const BULLET_LIFE_S = 9;
/** Bullets disappear before they reach the face. */
export const HEAD_CLEAR_R = 0.28;
export const ARENA_R = 4;

export const PICKUP_CHANCE = 0.3;
export const PICKUP_LIFE_S = 10;
export const PICKUP_MAGNET_R = 0.3;
export const PICKUP_COLLECT_R = 0.07;
/** Charges drift up to this distance from the head and wait there, within reach and away from the face. */
export const PICKUP_STOP_R = 0.55;

export const BANNER_S = 2;
export const POINTS_GRAZE = 10;
export const POINTS_CLEAN_WAVE = 1000;
export const POINTS_BOSS = 5000;

export const DEFAULT_HEAD: Vec3 = { x: 0, y: 1.6, z: 0 };
export const DEFAULT_SHIP: Vec3 = { x: 0.15, y: 1.25, z: -0.45 };

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  spark: { hp: 1, radius: 0.05, points: 50, fireEveryS: 0 },
  bloom: { hp: 6, radius: 0.13, points: 150, fireEveryS: 1.6 },
  fan: { hp: 10, radius: 0.16, points: 200, fireEveryS: 2.2 },
  hive: { hp: 220, radius: 0.45, points: 0, fireEveryS: 2 },
};

/** Seconds before a volley in which the enemy glows as a warning. */
export const TELEGRAPH_S = 0.4;
/** Seconds the flash of a hit lasts. */
export const HIT_FLASH_S = 0.12;
