import {
  BALL_R,
  CURVE_PADDLE_SPEED,
  MAX_BOUNCE_ANGLE,
  MAX_SPEED,
  MAX_SPIN,
  MIN_Z_SHARE,
  PADDLE_DEPTH,
  PADDLE_LEN,
  PUSH_MIN_SPEED,
  PUSH_TRANSFER,
  SERVE_SPEED,
  SMASH_PADDLE_SPEED,
  SPEEDUP,
  SPIN_FROM_SWEEP,
} from './table-pong.constants';
import type { TablePongShotTag, TablePongSide, TablePongState } from './table-pong.types';
import { clamp } from './table-pong-physics';

/**
 * Swept contact test in the paddle's frame: the ball's z relative to the paddle face crosses
 * the contact distance this step, and the ball's x is within the paddle's reach.
 */
export function checkPaddleHit(
  s: TablePongState,
  side: TablePongSide,
  prevPz: number,
  prevBallX: number,
  prevBallZ: number
): boolean {
  const px = side === 'P1' ? s.p1X : s.p2X;
  const pz = side === 'P1' ? s.p1Z : s.p2Z;
  const dir = side === 'P1' ? 1 : -1;
  const contact = PADDLE_DEPTH / 2 + BALL_R;
  const relPrev = (prevBallZ - prevPz) * dir;
  const relNow = (s.ballZ - pz) * dir;
  const crossedFace = relPrev <= -contact + 1e-4 && relNow > -contact;
  // A paddle swept sideways into the ball: the ball's center is inside the paddle's z band.
  const overlapping = relNow > -contact && relNow < 0;
  if (!crossedFace && !overlapping) return false;
  const t = !crossedFace || relNow === relPrev ? 1 : clamp((-contact - relPrev) / (relNow - relPrev), 0, 1);
  const xAtContact = prevBallX + (s.ballX - prevBallX) * t;
  if (Math.abs(xAtContact - px) > PADDLE_LEN / 2 + BALL_R) return false;
  s.ballX = xAtContact;
  s.ballZ = pz - dir * (contact + 1e-3);
  return true;
}

/** Classic Pong return: the contact point sets the angle, the paddle adds speed and spin. `push` is its speed towards the rival. */
export function bounceOffPaddle(s: TablePongState, side: TablePongSide, paddle: { vx: number; push: number }): void {
  const dir = side === 'P1' ? -1 : 1; // outgoing z direction
  const { vx, push } = paddle;
  const px = side === 'P1' ? s.p1X : s.p2X;

  const offset = clamp((s.ballX - px) / (PADDLE_LEN / 2 + BALL_R), -1, 1);
  const angle = offset * MAX_BOUNCE_ANGLE;
  const currentSpeed = Math.hypot(s.ballVx, s.ballVz);
  let speed = Math.max(SERVE_SPEED, currentSpeed * SPEEDUP);
  let tag: TablePongShotTag = null;

  if (push > PUSH_MIN_SPEED) speed += push * PUSH_TRANSFER;
  if (push > SMASH_PADDLE_SPEED) tag = 'smash';
  speed = Math.min(MAX_SPEED, speed);

  // Classic rule in world x: a hit on the paddle's +x half sends the ball towards +x.
  s.ballVx = Math.sin(angle) * speed;
  s.ballVz = Math.cos(angle) * speed * dir;
  s.spin = 0;
  if (Math.abs(vx) > CURVE_PADDLE_SPEED) {
    s.spin = clamp(vx * SPIN_FROM_SWEEP, -MAX_SPIN, MAX_SPIN);
    s.ballVx += vx * 0.15;
    if (!tag) tag = 'curve';
  }
  enforceMinZShare(s);
  s.shotTag = tag;
  s.rally += 1;
  s.bestRally = Math.max(s.bestRally, s.rally);
}

/** Keeps at least MIN_Z_SHARE of the speed along z so the ball always progresses. */
export function enforceMinZShare(s: TablePongState): void {
  const speed = Math.hypot(s.ballVx, s.ballVz);
  if (speed === 0) return;
  const minVz = speed * MIN_Z_SHARE;
  if (Math.abs(s.ballVz) < minVz) {
    const sign = s.ballVz >= 0 ? 1 : -1;
    s.ballVz = sign * minVz;
    s.ballVx = Math.sign(s.ballVx || 1) * Math.sqrt(Math.max(0, speed * speed - minVz * minVz));
  }
}
