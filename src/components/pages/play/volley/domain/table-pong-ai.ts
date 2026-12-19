import type { PongAiDifficulty } from './pong.types';
import {
  BALL_R,
  P1_Z_MAX,
  P1_Z_MIN,
  PADDLE_DEPTH,
  PADDLE_LEN,
  PADDLE_MAX_X,
  TABLE_AI_PROFILES,
} from './table-pong.constants';
import type { TablePongState } from './table-pong.types';
import { clamp, predictCrossingX } from './table-pong-physics';

/** The computer rival: reads the ball with a human-like delay and error, and sometimes tries a trick shot. */
export class TablePongAi {
  private velX = 0;
  private error = 0;
  private trick: 'smash' | 'curve' | null = null;
  private tracking = false;

  constructor(private readonly random: () => number) {}

  reset(): void {
    this.velX = 0;
    this.error = 0;
    this.trick = null;
    this.tracking = false;
  }

  /** The ball is out of play: forget what was read about it. */
  loseTrack(): void {
    this.tracking = false;
  }

  /** The trick planned for the shot being played now, if any. */
  takeTrick(): 'smash' | 'curve' | null {
    const trick = this.trick;
    this.trick = null;
    this.tracking = false;
    return trick;
  }

  move(s: TablePongState, difficulty: PongAiDifficulty, dt: number): void {
    const profile = TABLE_AI_PROFILES[difficulty];
    const lineZ = s.p2Z + PADDLE_DEPTH / 2 + BALL_R;
    const incoming = s.serveDelay === 0 && s.ballVz < 0;
    const distance = s.ballZ - lineZ;

    let targetX: number;
    if (incoming && distance < profile.reactDistance) {
      if (!this.tracking) {
        this.tracking = true;
        this.error = (this.random() * 2 - 1) * profile.errorRadius;
        if (this.random() < profile.missChance) {
          // A misread: aim so the ball passes just outside the paddle's reach.
          const side = this.error >= 0 ? 1 : -1;
          this.error = side * (PADDLE_LEN / 2 + BALL_R + 0.03 + this.random() * 0.05);
        }
        const roll = this.random();
        this.trick = roll < profile.trickChance / 2 ? 'smash' : roll < profile.trickChance ? 'curve' : null;
      }
      const crossing = predictCrossingX(s.ballX, s.ballZ, s.ballVx, s.ballVz, lineZ) ?? s.ballX;
      targetX = crossing + this.error;
    } else {
      this.tracking = false;
      targetX = s.ballX * 0.2;
    }

    // Accelerate towards the target, capped, braking near it.
    const delta = targetX - s.p2X;
    const desired = clamp(delta * 8, -profile.maxSpeed, profile.maxSpeed);
    const maxDv = profile.accel * dt;
    this.velX += clamp(desired - this.velX, -maxDv, maxDv);
    s.p2X = clamp(s.p2X + this.velX * dt, -PADDLE_MAX_X, PADDLE_MAX_X);

    // A trick shot is a short lunge (smash) or sideways sweep (curve) right before contact.
    let homeZ = -P1_Z_MAX;
    if (incoming && this.trick === 'smash' && distance < 0.18) {
      homeZ = -P1_Z_MAX + (0.18 - distance) * 1.4;
    }
    s.p2Z = clamp(homeZ, -P1_Z_MAX, -P1_Z_MIN);
  }
}
