import { PADDLE_HOME_INSET, TABLE_HALF_L } from '../../domain/table-pong.constants';

export const BALL_TRAIL = [
  { size: 0.036, opacity: 0.5 },
  { size: 0.031, opacity: 0.38 },
  { size: 0.026, opacity: 0.28 },
  { size: 0.021, opacity: 0.2 },
  { size: 0.016, opacity: 0.13 },
  { size: 0.012, opacity: 0.08 },
];

/** Home z of the robot: its shoulder ~0.3 m behind the paddle's home line, so the hand reaches the grip. */
export const OPPONENT_Z = -(TABLE_HALF_L - PADDLE_HOME_INSET) - 0.3 + 0.06;
/** Top of the paddle's grip over the table, in meters. */
export const PADDLE_GRIP_TOP = 0.126;
export const SHOCKWAVE_MS = 280;
