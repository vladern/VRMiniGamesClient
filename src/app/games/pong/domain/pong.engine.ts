export const PONG_WIDTH = 720;
export const PONG_HEIGHT = 420;
export const PADDLE_WIDTH = 12;
export const PADDLE_HEIGHT = 84;
export const BALL_SIZE = 12;
export const WIN_SCORE = 7;

export type PongMode = 'ai' | '2p';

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
  p1Y: number;
  p2Y: number;
  ballX: number;
  ballY: number;
  ballVX: number;
  ballVY: number;
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  paused: boolean;
  winner: 'P1' | 'P2' | null;
}

export class PongEngine {
  private state: PongState;

  constructor(mode: PongMode = 'ai') {
    this.state = this.createInitialState(mode);
  }

  private createInitialState(mode: PongMode): PongState {
    return {
      mode,
      p1Y: (PONG_HEIGHT - PADDLE_HEIGHT) / 2,
      p2Y: (PONG_HEIGHT - PADDLE_HEIGHT) / 2,
      ballX: PONG_WIDTH / 2,
      ballY: PONG_HEIGHT / 2,
      ballVX: 320,
      ballVY: 150,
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
  }

  step(dtSeconds: number, input: PongInput): void {
    if (this.state.paused || this.state.winner) return;

    const dt = Math.min(dtSeconds, 0.05);
    const paddleSpeed = 380;

    // Player 1 movement
    if (input.p1Up) this.state.p1Y -= paddleSpeed * dt;
    if (input.p1Down) this.state.p1Y += paddleSpeed * dt;
    this.state.p1Y = this.clampPaddle(this.state.p1Y);

    // Player 2 movement (AI or human)
    if (this.state.mode === 'ai') {
      const targetCenter = this.state.ballY;
      const aiCenter = this.state.p2Y + PADDLE_HEIGHT / 2;
      const aiSpeed = 290;
      const diff = targetCenter - aiCenter;
      if (Math.abs(diff) > 8) {
        this.state.p2Y += Math.sign(diff) * Math.min(Math.abs(diff), aiSpeed * dt);
      }
    } else {
      if (input.p2Up) this.state.p2Y -= paddleSpeed * dt;
      if (input.p2Down) this.state.p2Y += paddleSpeed * dt;
    }
    this.state.p2Y = this.clampPaddle(this.state.p2Y);

    // Move ball
    this.state.ballX += this.state.ballVX * dt;
    this.state.ballY += this.state.ballVY * dt;

    // Top/bottom wall bounce
    if (this.state.ballY - BALL_SIZE / 2 <= 0) {
      this.state.ballY = BALL_SIZE / 2;
      this.state.ballVY = Math.abs(this.state.ballVY);
    } else if (this.state.ballY + BALL_SIZE / 2 >= PONG_HEIGHT) {
      this.state.ballY = PONG_HEIGHT - BALL_SIZE / 2;
      this.state.ballVY = -Math.abs(this.state.ballVY);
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
      this.deflectOffPaddle(this.state.p1Y, 1);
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
      this.deflectOffPaddle(this.state.p2Y, -1);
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

  private deflectOffPaddle(paddleY: number, dirX: 1 | -1): void {
    const relative = (this.state.ballY - (paddleY + PADDLE_HEIGHT / 2)) / (PADDLE_HEIGHT / 2);
    const clamped = Math.max(-1, Math.min(1, relative));
    const speed = Math.min(620, Math.hypot(this.state.ballVX, this.state.ballVY) * 1.06);
    const angle = clamped * (Math.PI / 3.2);
    this.state.ballVX = Math.cos(angle) * speed * dirX;
    this.state.ballVY = Math.sin(angle) * speed;
    this.state.rally += 1;
    if (this.state.rally > this.state.bestRally) {
      this.state.bestRally = this.state.rally;
    }
  }

  private checkWinOrServe(serveDir: 1 | -1): void {
    this.state.rally = 0;
    if (this.state.p1Score >= WIN_SCORE) {
      this.state.winner = 'P1';
      return;
    }
    if (this.state.p2Score >= WIN_SCORE) {
      this.state.winner = 'P2';
      return;
    }
    this.state.ballX = PONG_WIDTH / 2;
    this.state.ballY = PONG_HEIGHT / 2;
    this.state.ballVX = 320 * serveDir;
    this.state.ballVY = (Math.random() > 0.5 ? 1 : -1) * 140;
  }

  private clampPaddle(y: number): number {
    return Math.max(0, Math.min(PONG_HEIGHT - PADDLE_HEIGHT, y));
  }
}
