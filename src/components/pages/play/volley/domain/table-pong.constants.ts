import type { PongAiDifficulty } from './pong.types';
import type { TablePongAiProfile } from './table-pong.types';

/** Table space, in meters: origin at the table center, +z towards the local player (P1). */
export const TABLE_HALF_W = 0.5;

export const TABLE_HALF_L = 0.9;
export const PADDLE_LEN = 0.2;
export const PADDLE_DEPTH = 0.03;
export const PADDLE_ZONE_DEPTH = 0.32;
export const PADDLE_HOME_INSET = 0.04;
export const BALL_R = 0.022;
export const WIN_SCORE_TABLE = 7;
export const SERVE_DELAY = 0.9;
export const SERVE_SPEED = 0.8;
export const MAX_SPEED = 2.2;

/** Forward paddle speed (m/s) from which a push counts as a smash. Softer pushes still speed the ball up. */
export const SMASH_PADDLE_SPEED = 0.7;

export const CURVE_PADDLE_SPEED = 0.9;
export const MAX_BOUNCE_ANGLE = (55 * Math.PI) / 180;
export const MIN_Z_SHARE = 0.45;
export const SPEEDUP = 1.04;

/** Part of the forward paddle speed that goes into the ball; slower pushes than the minimum are hand tremor. */
export const PUSH_TRANSFER = 0.6;

export const PUSH_MIN_SPEED = 0.12;
export const AI_SMASH_PUSH = 0.9;
export const SPIN_FROM_SWEEP = 1.6;
export const MAX_SPIN = 2.2;
export const SPIN_DECAY = 1.4;
export const KEY_PADDLE_SPEED = 1.3;
export const PADDLE_VEL_SMOOTHING = 18;
export const TRAIL_LEN = 6;

export const TABLE_AI_PROFILES: Record<PongAiDifficulty, TablePongAiProfile> = {
  chill: { maxSpeed: 0.5, accel: 2.2, reactDistance: 0.85, errorRadius: 0.12, trickChance: 0.03, missChance: 0.3 },
  arcade: { maxSpeed: 0.75, accel: 3.4, reactDistance: 1.1, errorRadius: 0.09, trickChance: 0.08, missChance: 0.24 },
  pro: { maxSpeed: 1.5, accel: 8, reactDistance: 1.6, errorRadius: 0.05, trickChance: 0.3, missChance: 0.06 },
};

export const PADDLE_MAX_X = TABLE_HALF_W - PADDLE_LEN / 2;

/** Paddle center z range for P1 (positive side). P2 uses the negated range. */
export const P1_Z_MIN = TABLE_HALF_L - PADDLE_ZONE_DEPTH;

export const P1_Z_MAX = TABLE_HALF_L - PADDLE_HOME_INSET;
