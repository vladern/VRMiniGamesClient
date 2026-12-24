import { TablePongAi } from './table-pong-ai';
import { bounceOffPaddle, checkPaddleHit, enforceMinZShare } from './table-pong-ball';
import { smoothPaddleVelocity } from './table-pong-paddles';
import { copyMirrored, createTablePongState, toSnapshot } from './table-pong-state';
import type { PongAiDifficulty, PongMatchMeta, PongMode } from './pong.types';
import type {
  TablePongEvent,
  TablePongInput,
  TablePongOptions,
  TablePongSide,
  TablePongSnapshot,
  TablePongState,
} from './table-pong.types';
import {
  AI_SMASH_PUSH,
  BALL_R,
  CURVE_PADDLE_SPEED,
  KEY_PADDLE_SPEED,
  P1_Z_MAX,
  P1_Z_MIN,
  PADDLE_DEPTH,
  PADDLE_MAX_X,
  SERVE_DELAY,
  SERVE_SPEED,
  SPIN_DECAY,
  TABLE_HALF_L,
  TABLE_HALF_W,
  TRAIL_LEN,
  WIN_SCORE_TABLE,
} from './table-pong.constants';
import { clamp, predictCrossingX } from './table-pong-physics';

export class TablePongEngine {
  private state: TablePongState;
  private difficulty: PongAiDifficulty = 'arcade';
  private readonly random: () => number;
  private p1Target: { x: number; z: number } | null = null;
  private p2Remote: { x: number; z: number } | null = null;
  private readonly ai: TablePongAi;
  private trailTimer = 0;
  /** Paddle z before this step's movement, for the swept contact test. */
  private p1PrevZ = P1_Z_MAX;
  private p2PrevZ = -P1_Z_MAX;

  constructor(mode: PongMode = 'ai', options: TablePongOptions = {}) {
    this.random = options.random ?? Math.random;
    this.ai = new TablePongAi(this.random);
    this.state = this.createInitialState(mode);
  }

  getState(): TablePongState {
    return this.state;
  }

  getSnapshot(): TablePongSnapshot {
    return toSnapshot(this.state);
  }

  setDifficulty(difficulty: PongAiDifficulty): void {
    this.difficulty = difficulty;
    this.state.difficulty = difficulty;
  }

  setMode(mode: PongMode): void {
    this.state = this.createInitialState(mode);
  }

  reset(): void {
    this.state = this.createInitialState(this.state.mode);
  }

  togglePause(): void {
    if (!this.state.winner) this.state.paused = !this.state.paused;
  }

  syncMatchMeta(meta: PongMatchMeta): void {
    this.state.p1Score = meta.p1Score;
    this.state.p2Score = meta.p2Score;
    if (meta.rally !== undefined) this.state.rally = meta.rally;
    this.state.bestRally = Math.max(this.state.bestRally, meta.bestRally);
    this.state.paused = meta.paused;
    this.state.winner = meta.winner;
  }

  /** Absolute paddle target for P1 in table space (hand or mouse). Clamped to P1's zone. */
  setPaddleTarget(x: number, z: number): void {
    this.p1Target = { x, z };
  }

  clearPaddleTarget(): void {
    this.p1Target = null;
  }

  /** P2 paddle position from a remote player or a second finger, already in this engine's table space. */
  setOpponentPaddle(x: number, z: number): void {
    this.p2Remote = { x, z };
  }

  clearOpponentPaddle(): void {
    this.p2Remote = null;
  }

  /** Guest view: the host's snapshot turned around so the guest sits at the near end. */
  applyMirroredHostSnapshot(snap: TablePongSnapshot): void {
    copyMirrored(snap, this.state);
    this.updatePrediction();
    this.pushTrail(1 / 60);
  }

  /** Moves only the local paddle (guest side of an online match). */
  stepLocalPaddle(dt: number, input: TablePongInput = {}): void {
    if (this.state.paused || this.state.winner) return;
    this.moveP1(dt, input);
  }

  step(dt: number, input: TablePongInput = {}): TablePongEvent[] {
    const s = this.state;
    const events: TablePongEvent[] = [];
    if (s.paused || s.winner || dt <= 0) return events;

    this.moveP1(dt, input);
    this.moveP2(dt, input);

    if (s.serveDelay > 0) {
      s.serveDelay = Math.max(0, s.serveDelay - dt);
      if (s.serveDelay === 0) this.serve();
      this.updatePrediction();
      return events;
    }

    const prevX = s.ballX;
    const prevZ = s.ballZ;

    // Spin bends the path sideways and fades out.
    if (s.spin !== 0) {
      s.ballVx += s.spin * dt;
      s.spin *= Math.exp(-SPIN_DECAY * dt);
      if (Math.abs(s.spin) < 0.01) s.spin = 0;
      enforceMinZShare(s);
    }

    s.ballX += s.ballVx * dt;
    s.ballZ += s.ballVz * dt;

    const railX = TABLE_HALF_W - BALL_R;
    if (s.ballX > railX || s.ballX < -railX) {
      s.ballX = s.ballX > railX ? 2 * railX - s.ballX : -2 * railX - s.ballX;
      s.ballX = clamp(s.ballX, -railX, railX);
      s.ballVx = -s.ballVx;
      s.spin *= -0.5;
      events.push({ type: 'wall', x: s.ballX, z: s.ballZ, rally: s.rally });
    }

    const hitP1 = s.ballVz > 0 && checkPaddleHit(s, 'P1', this.p1PrevZ, prevX, prevZ);
    const hitP2 = !hitP1 && s.ballVz < 0 && checkPaddleHit(s, 'P2', this.p2PrevZ, prevX, prevZ);
    if (hitP1 || hitP2) {
      const side: TablePongSide = hitP1 ? 'P1' : 'P2';
      this.applyHit(side);
      events.push({
        type: side === 'P1' ? 'paddle-p1' : 'paddle-p2',
        x: s.ballX,
        z: s.ballZ,
        rally: s.rally,
        shotTag: s.shotTag,
      });
    }

    if (s.ballZ > TABLE_HALF_L + BALL_R) {
      this.scorePoint('P2', events);
    } else if (s.ballZ < -TABLE_HALF_L - BALL_R) {
      this.scorePoint('P1', events);
    }

    this.updatePrediction();
    this.pushTrail(dt);
    return events;
  }

  private createInitialState(mode: PongMode): TablePongState {
    this.p1Target = null;
    this.p2Remote = null;
    this.ai.reset();
    this.trailTimer = 0;
    this.p1PrevZ = P1_Z_MAX;
    this.p2PrevZ = -P1_Z_MAX;
    return createTablePongState(mode, this.difficulty, this.random() < 0.5);
  }

  private serve(): void {
    const s = this.state;
    const dir = s.ballVz >= 0 ? 1 : -1;
    const angle = (this.random() * 2 - 1) * ((25 * Math.PI) / 180);
    s.ballX = 0;
    s.ballZ = 0;
    s.ballVx = Math.sin(angle) * SERVE_SPEED;
    s.ballVz = Math.cos(angle) * SERVE_SPEED * dir;
    s.spin = 0;
    s.shotTag = null;
  }

  private scorePoint(scorer: TablePongSide, events: TablePongEvent[]): void {
    const s = this.state;
    if (scorer === 'P1') s.p1Score += 1;
    else s.p2Score += 1;
    events.push({ type: scorer === 'P1' ? 'score-p1' : 'score-p2', x: s.ballX, z: s.ballZ, rally: s.rally });
    s.bestRally = Math.max(s.bestRally, s.rally);
    s.rally = 0;
    s.ballX = 0;
    s.ballZ = 0;
    s.ballVx = 0;
    // Serve towards the side that conceded: P1 conceded when P2 scored.
    s.ballVz = scorer === 'P2' ? 1e-3 : -1e-3;
    s.spin = 0;
    s.shotTag = null;
    s.serveDelay = SERVE_DELAY;
    s.trail = [];
    this.ai.loseTrack();
    if (s.p1Score >= WIN_SCORE_TABLE) s.winner = 'P1';
    else if (s.p2Score >= WIN_SCORE_TABLE) s.winner = 'P2';
  }

  private moveP1(dt: number, input: TablePongInput): void {
    const s = this.state;
    const prevX = s.p1X;
    const prevZ = s.p1Z;
    this.p1PrevZ = prevZ;
    let nextX = s.p1X;
    let nextZ = s.p1Z;
    if (this.p1Target) {
      nextX = this.p1Target.x;
      nextZ = this.p1Target.z;
    } else {
      const dx = (input.p1Right ? 1 : 0) - (input.p1Left ? 1 : 0);
      const dz = (input.p1Down ? 1 : 0) - (input.p1Up ? 1 : 0);
      nextX += dx * KEY_PADDLE_SPEED * dt;
      nextZ += dz * KEY_PADDLE_SPEED * dt;
    }
    s.p1X = clamp(nextX, -PADDLE_MAX_X, PADDLE_MAX_X);
    s.p1Z = clamp(nextZ, P1_Z_MIN, P1_Z_MAX);
    smoothPaddleVelocity(s, 'P1', (s.p1X - prevX) / dt, (s.p1Z - prevZ) / dt, dt);
  }

  private moveP2(dt: number, input: TablePongInput): void {
    const s = this.state;
    const prevX = s.p2X;
    const prevZ = s.p2Z;
    this.p2PrevZ = prevZ;
    if (s.mode === 'ai') {
      this.ai.move(s, this.difficulty, dt);
    } else if (this.p2Remote) {
      s.p2X = clamp(this.p2Remote.x, -PADDLE_MAX_X, PADDLE_MAX_X);
      s.p2Z = clamp(this.p2Remote.z, -P1_Z_MAX, -P1_Z_MIN);
    } else {
      // Local second player on the same keyboard, seen from P1's side.
      const dx = (input.p2Right ? 1 : 0) - (input.p2Left ? 1 : 0);
      const dz = (input.p2Down ? 1 : 0) - (input.p2Up ? 1 : 0);
      s.p2X = clamp(s.p2X + dx * KEY_PADDLE_SPEED * dt, -PADDLE_MAX_X, PADDLE_MAX_X);
      s.p2Z = clamp(s.p2Z + dz * KEY_PADDLE_SPEED * dt, -P1_Z_MAX, -P1_Z_MIN);
    }
    smoothPaddleVelocity(s, 'P2', (s.p2X - prevX) / dt, (s.p2Z - prevZ) / dt, dt);
  }

  private applyHit(side: TablePongSide): void {
    const s = this.state;
    if (side === 'P1') {
      bounceOffPaddle(s, side, { vx: s.p1Vx, push: -s.p1Vz });
    } else if (s.mode === 'ai') {
      const trick = this.ai.takeTrick();
      const vx = trick === 'curve' ? (this.random() < 0.5 ? -1 : 1) * CURVE_PADDLE_SPEED * 1.3 : s.p2Vx;
      bounceOffPaddle(s, side, { vx, push: trick === 'smash' ? AI_SMASH_PUSH : 0 });
    } else {
      bounceOffPaddle(s, side, { vx: s.p2Vx, push: s.p2Vz });
    }
  }

  private updatePrediction(): void {
    const s = this.state;
    s.approachingPlayer = s.serveDelay === 0 && s.ballVz > 0;
    if (s.approachingPlayer) {
      const lineZ = s.p1Z - PADDLE_DEPTH / 2 - BALL_R;
      s.predictedX = predictCrossingX(s.ballX, s.ballZ, s.ballVx, s.ballVz, lineZ) ?? s.ballX;
    }
  }

  private pushTrail(dt: number): void {
    const s = this.state;
    this.trailTimer += dt;
    if (this.trailTimer < 1 / 45) return;
    this.trailTimer = 0;
    s.trail.unshift({ x: s.ballX, z: s.ballZ });
    if (s.trail.length > TRAIL_LEN) s.trail.length = TRAIL_LEN;
  }
}
