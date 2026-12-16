export const PONG_WIDTH = 720;
export const PONG_HEIGHT = 420;
export const PADDLE_WIDTH = 12;
export const PADDLE_HEIGHT = 84;
export const BALL_SIZE = 12;
export const WIN_SCORE = 7;

export type PongMode = 'ai' | '2p';
export type PongAiDifficulty = 'chill' | 'arcade' | 'pro';

interface AiProfile2d {
  maxSpeed: number;
  accel: number;
  reactX: number;
  errorRange: number;
  wallLagSeconds: number;
}

const AI_DIFFICULTY_PROFILES_2D: Record<PongAiDifficulty, AiProfile2d> = {
  chill: { maxSpeed: 185, accel: 720, reactX: PONG_WIDTH * 0.48, errorRange: 28, wallLagSeconds: 0.18 },
  arcade: { maxSpeed: 240, accel: 960, reactX: PONG_WIDTH * 0.36, errorRange: 18, wallLagSeconds: 0.11 },
  pro: { maxSpeed: 315, accel: 1350, reactX: PONG_WIDTH * 0.24, errorRange: 8, wallLagSeconds: 0.05 },
};

export interface PongInput {
  p1Up: boolean;
  p1Down: boolean;
  p2Up: boolean;
  p2Down: boolean;
}

export interface PongMatchMeta {
  p1Score: number;
  p2Score: number;
  rally?: number;
  bestRally: number;
  paused: boolean;
  winner: 'P1' | 'P2' | null;
}

export interface PongState {
  mode: PongMode;
  difficulty: PongAiDifficulty;
  p1Y: number;
  p2Y: number;
  ballX: number;
  ballY: number;
  ballVX: number;
  ballVY: number;
  spinY: number;
  serveDelay: number;
  shotTag: 'curve' | 'smash' | null;
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  paused: boolean;
  winner: 'P1' | 'P2' | null;
}

export class PongEngine {
  private state: PongState;
  private currentDifficulty: PongAiDifficulty = 'arcade';
  private aiVelY = 0;
  private aiOffsetY = 0;
  private aiWallLagTimer = 0;
  private prevP1Y = (PONG_HEIGHT - PADDLE_HEIGHT) / 2;

  constructor(mode: PongMode = 'ai') {
    this.state = this.createInitialState(mode);
  }

  private createInitialState(mode: PongMode): PongState {
    const startY = (PONG_HEIGHT - PADDLE_HEIGHT) / 2;
    this.aiVelY = 0;
    this.aiOffsetY = 0;
    this.aiWallLagTimer = 0;
    this.prevP1Y = startY;
    return {
      mode,
      difficulty: this.currentDifficulty,
      p1Y: startY,
      p2Y: startY,
      ballX: PONG_WIDTH / 2,
      ballY: PONG_HEIGHT / 2,
      ballVX: 320,
      ballVY: 150,
      spinY: 0,
      serveDelay: 0,
      shotTag: null,
      p1Score: 0,
      p2Score: 0,
      rally: 0,
      bestRally: 0,
      paused: false,
      winner: null,
    };
  }

  getState(): PongState {
    return this.state;
  }

  setDifficulty(difficulty: PongAiDifficulty): void {
    this.currentDifficulty = difficulty;
    this.state.difficulty = difficulty;
  }

  setMode(mode: PongMode): void {
    this.state = this.createInitialState(mode);
  }

  togglePause(): void {
    if (!this.state.winner) {
      this.state.paused = !this.state.paused;
    }
  }

  reset(): void {
    this.state = this.createInitialState(this.state.mode);
  }

  syncMatchMeta(meta: PongMatchMeta): void {
    this.state.p1Score = meta.p1Score;
    this.state.p2Score = meta.p2Score;
    if (meta.rally !== undefined) this.state.rally = meta.rally;
    this.state.bestRally = Math.max(this.state.bestRally, meta.bestRally);
    this.state.paused = meta.paused;
    this.state.winner = meta.winner;
  }

  setP2Y(y: number): void {
    this.state.p2Y = this.clampPaddle(y);
  }

  applyRemoteSnapshot(
    snap: Pick<
      PongState,
      | 'p1Y'
      | 'p2Y'
      | 'ballX'
      | 'ballY'
      | 'ballVX'
      | 'ballVY'
      | 'p1Score'
      | 'p2Score'
      | 'rally'
      | 'bestRally'
      | 'paused'
      | 'winner'
    >,
    preserveLocalP2 = true
  ): void {
    this.state.p1Y = this.clampPaddle(snap.p1Y);
    if (!preserveLocalP2) {
      this.state.p2Y = this.clampPaddle(snap.p2Y);
    }
    this.state.ballX = snap.ballX;
    this.state.ballY = snap.ballY;
    this.state.ballVX = snap.ballVX;
    this.state.ballVY = snap.ballVY;
    this.state.p1Score = snap.p1Score;
    this.state.p2Score = snap.p2Score;
    this.state.rally = snap.rally;
    this.state.bestRally = Math.max(this.state.bestRally, snap.bestRally);
    this.state.paused = snap.paused;
    this.state.winner = snap.winner;
    const maybeExt = snap as Partial<Pick<PongState, 'spinY' | 'serveDelay' | 'shotTag'>>;
    if (typeof maybeExt.spinY === 'number') this.state.spinY = maybeExt.spinY;
    if (typeof maybeExt.serveDelay === 'number') this.state.serveDelay = maybeExt.serveDelay;
    if (maybeExt.shotTag !== undefined) this.state.shotTag = maybeExt.shotTag ?? null;
  }

  step(dtSeconds: number, input: PongInput): void {
    if (this.state.paused || this.state.winner) return;

    const dt = Math.min(Math.max(0, dtSeconds), 0.05);
    const paddleSpeed = 380;

    // Player 1 movement + tracked paddle swipe velocity
    const prevY = this.state.p1Y;
    if (input.p1Up) this.state.p1Y -= paddleSpeed * dt;
    if (input.p1Down) this.state.p1Y += paddleSpeed * dt;
    this.state.p1Y = this.clampPaddle(this.state.p1Y);
    const p1VelY = dt > 0 ? (this.state.p1Y - prevY) / dt : 0;
    this.prevP1Y = this.state.p1Y;

    // Player 2 movement (humanized difficulty-tuned AI or human)
    if (this.state.mode === 'ai') {
      this.aiWallLagTimer = Math.max(0, this.aiWallLagTimer - dt);
      const profile = AI_DIFFICULTY_PROFILES_2D[this.state.difficulty];
      const aiCenter = this.state.p2Y + PADDLE_HEIGHT / 2;
      const chasing = this.state.ballVX > 0 && this.state.ballX >= profile.reactX && this.aiWallLagTimer <= 0;
      const targetCenter = chasing ? this.state.ballY + this.aiOffsetY : PONG_HEIGHT / 2;
      const diff = targetCenter - aiCenter;
      const cap = chasing ? profile.maxSpeed : profile.maxSpeed * 0.55;
      const desiredVel = Math.abs(diff) > 8 ? Math.sign(diff) * Math.min(cap, Math.abs(diff) * 7) : 0;
      const dv = desiredVel - this.aiVelY;
      const maxDv = profile.accel * dt;
      this.aiVelY += Math.abs(dv) <= maxDv ? dv : Math.sign(dv) * maxDv;
      this.state.p2Y += this.aiVelY * dt;
    } else {
      if (input.p2Up) this.state.p2Y -= paddleSpeed * dt;
      if (input.p2Down) this.state.p2Y += paddleSpeed * dt;
    }
    this.state.p2Y = this.clampPaddle(this.state.p2Y);

    if (this.state.serveDelay > 0) {
      this.state.serveDelay = Math.max(0, this.state.serveDelay - dt);
      return;
    }

    // Move ball + Magnus curve
    this.state.ballVY += this.state.spinY * dt * 1.4;
    this.state.spinY *= Math.max(0, 1 - dt * 0.9);
    this.state.ballX += this.state.ballVX * dt;
    this.state.ballY += this.state.ballVY * dt;

    // Top/bottom wall bounce
    let wallBounced = false;
    if (this.state.ballY - BALL_SIZE / 2 <= 0) {
      this.state.ballY = BALL_SIZE / 2;
      this.state.ballVY = Math.abs(this.state.ballVY);
      wallBounced = true;
    } else if (this.state.ballY + BALL_SIZE / 2 >= PONG_HEIGHT) {
      this.state.ballY = PONG_HEIGHT - BALL_SIZE / 2;
      this.state.ballVY = -Math.abs(this.state.ballVY);
      wallBounced = true;
    }
    if (wallBounced) {
      this.state.spinY *= 0.55;
      if (this.state.mode === 'ai') {
        this.aiWallLagTimer = AI_DIFFICULTY_PROFILES_2D[this.state.difficulty].wallLagSeconds;
      }
    }

    // Left paddle collision (P1)
    const p1Right = 24 + PADDLE_WIDTH;
    if (
      this.state.ballVX < 0 &&
      this.state.ballX - BALL_SIZE / 2 <= p1Right &&
      this.state.ballX + BALL_SIZE / 2 >= 24 &&
      this.state.ballY >= this.state.p1Y - BALL_SIZE / 2 &&
      this.state.ballY <= this.state.p1Y + PADDLE_HEIGHT + BALL_SIZE / 2
    ) {
      this.deflectOffPaddle(this.state.p1Y, 1, p1VelY);
      this.state.ballX = p1Right + BALL_SIZE / 2;
    }

    // Right paddle collision (P2 / AI)
    const p2Left = PONG_WIDTH - 24 - PADDLE_WIDTH;
    if (
      this.state.ballVX > 0 &&
      this.state.ballX + BALL_SIZE / 2 >= p2Left &&
      this.state.ballX - BALL_SIZE / 2 <= PONG_WIDTH - 24 &&
      this.state.ballY >= this.state.p2Y - BALL_SIZE / 2 &&
      this.state.ballY <= this.state.p2Y + PADDLE_HEIGHT + BALL_SIZE / 2
    ) {
      this.deflectOffPaddle(this.state.p2Y, -1, 0);
      this.state.ballX = p2Left - BALL_SIZE / 2;
    }

    // Scoring
    if (this.state.ballX < 0) {
      this.state.p2Score += 1;
      this.checkWinOrServe(-1);
    } else if (this.state.ballX > PONG_WIDTH) {
      this.state.p1Score += 1;
      this.checkWinOrServe(1);
    }
  }

  private deflectOffPaddle(paddleY: number, dirX: 1 | -1, paddleVelY: number): void {
    const relative = (this.state.ballY - (paddleY + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2);
    const clamped = Math.max(-1, Math.min(1, relative));
    let speed = Math.min(620, Math.hypot(this.state.ballVX, this.state.ballVY) * 1.06);
    const angle = clamped * (Math.PI / 3.2);

    if (dirX === 1) {
      const spin = Math.max(-180, Math.min(180, paddleVelY * 0.45));
      this.state.spinY = spin;
      if (Math.abs(spin) >= 90) {
        this.state.shotTag = 'curve';
      } else if (Math.abs(clamped) >= 0.72 || speed >= 460) {
        speed = Math.min(650, speed * 1.05);
        this.state.shotTag = 'smash';
      } else {
        this.state.shotTag = null;
      }
      const err = AI_DIFFICULTY_PROFILES_2D[this.state.difficulty].errorRange;
      this.aiOffsetY = (Math.random() * 2 - 1) * err;
    } else {
      this.state.spinY *= 0.35;
      this.state.shotTag = null;
    }

    this.state.ballVX = Math.cos(angle) * speed * dirX;
    this.state.ballVY = Math.sin(angle) * speed;
    this.state.rally += 1;
    if (this.state.rally > this.state.bestRally) {
      this.state.bestRally = this.state.rally;
    }
  }

  private checkWinOrServe(serveDir: 1 | -1): void {
    this.state.rally = 0;
    this.state.spinY = 0;
    this.state.shotTag = null;
    this.aiVelY = 0;
    this.aiOffsetY = 0;
    if (this.state.p1Score >= WIN_SCORE) {
      this.state.winner = 'P1';
      return;
    }
    if (this.state.p2Score >= WIN_SCORE) {
      this.state.winner = 'P2';
      return;
    }
    this.state.serveDelay = 0.45;
    this.state.ballX = PONG_WIDTH / 2;
    this.state.ballY = PONG_HEIGHT / 2;
    this.state.ballVX = 320 * serveDir;
    this.state.ballVY = (Math.random() > 0.5 ? 1 : -1) * 140;
  }

  private clampPaddle(y: number): number {
    return Math.max(0, Math.min(PONG_HEIGHT - PADDLE_HEIGHT, y));
  }
}
