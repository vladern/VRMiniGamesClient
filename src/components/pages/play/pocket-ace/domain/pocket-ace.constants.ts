import type { BossKind, EnemyKind, EnemyStats, Vec3 } from './pocket-ace.types';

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
export const SHOT_LIFE_S = 0.36;
export const SHOT_DAMAGE = 1;

export const OVERDRIVE_CHARGES = 4;
export const OVERDRIVE_S = 3;
export const OVERDRIVE_DPS = 40;
/** Less against a boss, so one beam never skips half of its fight. */
export const OVERDRIVE_BOSS_DPS = 20;
export const OVERDRIVE_LENGTH = 2.9;
export const OVERDRIVE_WIDTH = 0.06;

/** Bullets fly at this part of the speed of their pattern: the dome is small, and there must be time to see them come. */
export const BULLET_PACE = 0.6;
export const BULLET_LIFE_S = 9;
/** Bullets disappear before they reach the face. */
export const HEAD_CLEAR_R = 0.28;
/** The dome is a ball cut by the floor: its center is above it. Small, so the fight stays around the player. */
export const ARENA_R = 1.92;
export const ARENA_CENTER: Vec3 = { x: 0, y: 0.9, z: 0 };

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
/** Beating a boss before its target time pays this for each second left. */
export const POINTS_PER_SECOND_LEFT = 100;
export const BOSS_TARGET_S: Record<BossKind, number> = { hive: 35, prism: 50, reactor: 70 };

/** Pause with the count of points between two waves. */
export const COUNT_S = 2;
/** Slow motion when a boss dies and when the run is lost: how long, in real seconds, and how slow. */
export const SLOW_S = 1.4;
export const SLOW_RATE = 0.3;
/** A flash shows where an enemy will come in this long before it does. */
export const ARRIVAL_S = 1;
/** No bullet or mine is ever born closer than this to the ship. */
export const MIN_BIRTH_R = 0.4;

/** The ship can't be hit for this long after a pause. */
export const RESUME_SAFE_S = 1;

/** Arcade. */
export const MAX_MULTIPLIER = 10;
export const BOMB_MIN_MULTIPLIER = 2;
export const BOMB_R = 1;
/** The bomb destroys every enemy with this life or less. */
export const BOMB_KILL_HP = 12;

export const MAX_BULLETS = 600;
export const MAX_MINES = 14;
/** Half the width of a laser that can hit, in metres. */
export const LASER_R = 0.012;

export const DEFAULT_HEAD: Vec3 = { x: 0, y: 1.6, z: 0 };
export const DEFAULT_SHIP: Vec3 = { x: 0.15, y: 1.25, z: -0.45 };

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  spark: { hp: 1, radius: 0.05, points: 50, fireEveryS: 0 },
  bloom: { hp: 6, radius: 0.13, points: 150, fireEveryS: 1.6 },
  fan: { hp: 10, radius: 0.16, points: 200, fireEveryS: 2.2 },
  scissor: { hp: 18, radius: 0.16, points: 400, fireEveryS: 1.5 },
  sower: { hp: 12, radius: 0.15, points: 300, fireEveryS: 0 },
  warden: { hp: 30, radius: 0.2, points: 600, fireEveryS: 1.6 },
  mine: { hp: 2, radius: 0.05, points: 20, fireEveryS: 0 },
  pod: { hp: 10, radius: 0.12, points: 250, fireEveryS: 0 },
  plate: { hp: 12, radius: 0.12, points: 300, fireEveryS: 0 },
  hive: { hp: 140, radius: 0.25, points: 0, fireEveryS: 1.7 },
  prism: { hp: 150, radius: 0.25, points: 0, fireEveryS: 5 },
  reactor: { hp: 220, radius: 0.25, points: 0, fireEveryS: 1.3 },
};

/** Parts that turn around a boss when it appears, at `ringR` metres and `aheadM` in front of it. */
export const BOSS_PARTS: Record<BossKind, { kind: EnemyKind; count: number; ringR: number; aheadM: number } | null> = {
  hive: { kind: 'pod', count: 4, ringR: 0.37, aheadM: 0.04 },
  prism: null,
  // Close together in front of the core, like the petals of an iris.
  reactor: { kind: 'plate', count: 5, ringR: 0.21, aheadM: 0.21 },
};

/** Seconds before a volley in which the enemy glows as a warning. */
export const TELEGRAPH_S = 0.4;
/** Seconds the flash of a hit lasts. */
export const HIT_FLASH_S = 0.12;
