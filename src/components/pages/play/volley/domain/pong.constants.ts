import type { AiProfile2d, PongAiDifficulty } from './pong.types';

export const PONG_WIDTH = 720;
export const PONG_HEIGHT = 420;
export const PADDLE_WIDTH = 12;
export const PADDLE_HEIGHT = 84;
export const BALL_SIZE = 12;
export const WIN_SCORE = 7;

export const AI_DIFFICULTY_PROFILES_2D: Record<PongAiDifficulty, AiProfile2d> = {
  chill: { maxSpeed: 185, accel: 720, reactX: PONG_WIDTH * 0.48, errorRange: 28, wallLagSeconds: 0.18 },
  arcade: { maxSpeed: 240, accel: 960, reactX: PONG_WIDTH * 0.36, errorRange: 18, wallLagSeconds: 0.11 },
  pro: { maxSpeed: 315, accel: 1350, reactX: PONG_WIDTH * 0.24, errorRange: 8, wallLagSeconds: 0.05 },
};
