import type { PongAiDifficulty, PongMatchMeta, PongMode } from './pong.engine';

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

const MAX_BOUNCE_ANGLE = (55 * Math.PI) / 180;
const MIN_Z_SHARE = 0.45;
const SPEEDUP = 1.04;
/** Part of the forward paddle speed that goes into the ball; slower pushes than the minimum are hand tremor. */
const PUSH_TRANSFER = 0.6;
const PUSH_MIN_SPEED = 0.12;
const AI_SMASH_PUSH = 0.9;
const SPIN_FROM_SWEEP = 1.6;
const MAX_SPIN = 2.2;
const SPIN_DECAY = 1.4;
const KEY_PADDLE_SPEED = 1.3;
const PADDLE_VEL_SMOOTHING = 18;
const TRAIL_LEN = 6;

export type TablePongShotTag = 'curve' | 'smash' | null;
export type TablePongSide = 'P1' | 'P2';

export interface TablePongInput {
  p1Left?: boolean;
  p1Right?: boolean;
  p1Up?: boolean;
  p1Down?: boolean;
  p2Left?: boolean;
  p2Right?: boolean;
  p2Up?: boolean;
  p2Down?: boolean;
}

export interface TablePongEvent {
  type: 'paddle-p1' | 'paddle-p2' | 'wall' | 'score-p1' | 'score-p2';
  x: number;
  z: number;
  rally: number;
  shotTag?: TablePongShotTag;
}

export interface TablePongAiProfile {
  maxSpeed: number;
  accel: number;
  /** The AI starts tracking once the ball is closer than this to its own goal line (m). */
  reactDistance: number;
  /** Max aiming error along x (m), rolled once per incoming ball. */
  errorRadius: number;
  /** Fraction of returns that are pushed (smash) or swept (curve). */
  trickChance: number;
  /** Chance per incoming ball that the AI misreads it and aims just past its paddle edge. */
  missChance: number;
}

export const TABLE_AI_PROFILES: Record<PongAiDifficulty, TablePongAiProfile> = {
  chill: { maxSpeed: 0.5, accel: 2.2, reactDistance: 0.85, errorRadius: 0.12, trickChance: 0.03, missChance: 0.3 },
  arcade: { maxSpeed: 0.75, accel: 3.4, reactDistance: 1.1, errorRadius: 0.09, trickChance: 0.08, missChance: 0.24 },
  pro: { maxSpeed: 1.5, accel: 8, reactDistance: 1.6, errorRadius: 0.05, trickChance: 0.3, missChance: 0.06 },
};

export interface TablePongSnapshot {
  p1X: number;
  p1Z: number;
  p2X: number;
  p2Z: number;
  ballX: number;
  ballZ: number;
  ballVx: number;
  ballVz: number;
  spin: number;
  serveDelay: number;
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  paused: boolean;
  winner: TablePongSide | null;
  shotTag: TablePongShotTag;
}

export interface TablePongState extends TablePongSnapshot {
  mode: PongMode;
  difficulty: PongAiDifficulty;
  /** Paddle velocities (m/s), measured from movement, used for smash/curve. */
  p1Vx: number;
  p1Vz: number;
  p2Vx: number;
  p2Vz: number;
  /** Predicted x where the ball reaches P1's paddle line, valid while approachingPlayer. */
  predictedX: number;
  approachingPlayer: boolean;
  trail: { x: number; z: number }[];
}

export interface TablePongOptions {
  random?: () => number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const PADDLE_MAX_X = TABLE_HALF_W - PADDLE_LEN / 2;
/** Paddle center z range for P1 (positive side). P2 uses the negated range. */
export const P1_Z_MIN = TABLE_HALF_L - PADDLE_ZONE_DEPTH;
export const P1_Z_MAX = TABLE_HALF_L - PADDLE_HOME_INSET;

/** Reflects a position moving along one axis between two rails at +-limit. */
export function reflectWithin(pos: number, limit: number): number {
  if (limit <= 0) return 0;
  const span = 4 * limit;
  let p = (((pos + limit) % span) + span) % span;
  if (p > 2 * limit) p = span - p;
  return p - limit;
}

/** Predicted ball x when it reaches the given z line, ignoring spin. Null if moving away. */
export function predictCrossingX(ballX: number, ballZ: number, vx: number, vz: number, lineZ: number): number | null {
  if (Math.abs(vz) < 1e-6) return null;
  const t = (lineZ - ballZ) / vz;
  if (t < 0) return null;
  return reflectWithin(ballX + vx * t, TABLE_HALF_W - BALL_R);
}

export class TablePongEngine {
  private state: TablePongState;
  private difficulty: PongAiDifficulty = 'arcade';
  private readonly random: () => number;
  private p1Target: { x: number; z: number } | null = null;
  private p2Remote: { x: number; z: number } | null = null;
  private aiVelX = 0;
  private aiError = 0;
  private aiTrick: 'smash' | 'curve' | null = null;
  private aiTrackingBall = false;
  private trailTimer = 0;
  /** Paddle z before this step's movement, for the swept contact test. */
  private p1PrevZ = P1_Z_MAX;
  private p2PrevZ = -P1_Z_MAX;

  constructor(mode: PongMode = 'ai', options: TablePongOptions = {}) {
    this.random = options.random ?? Math.random;
    this.state = this.createInitialState(mode);
  }

  getState(): TablePongState {
    return this.state;
  }

  getSnapshot(): TablePongSnapshot {
    const s = this.state;
    return {
      p1X: s.p1X,
      p1Z: s.p1Z,
      p2X: s.p2X,
      p2Z: s.p2Z,
      ballX: s.ballX,
      ballZ: s.ballZ,
      ballVx: s.ballVx,
      ballVz: s.ballVz,
      spin: s.spin,
      serveDelay: s.serveDelay,
      p1Score: s.p1Score,
      p2Score: s.p2Score,
      rally: s.rally,
      bestRally: s.bestRally,
      paused: s.paused,
      winner: s.winner,
      shotTag: s.shotTag,
    };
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

  /** P2 paddle position from a remote player, already in this engine's table space. */
  setOpponentPaddle(x: number, z: number): void {
    this.p2Remote = { x, z };
  }

  /** Guest view: the host's snapshot turned around so the guest sits at the near end. */
  applyMirroredHostSnapshot(snap: TablePongSnapshot): void {
    const s = this.state;
    s.p2X = -snap.p1X;
    s.p2Z = -snap.p1Z;
    s.ballX = -snap.ballX;
    s.ballZ = -snap.ballZ;
    s.ballVx = -snap.ballVx;
    s.ballVz = -snap.ballVz;
    s.spin = -snap.spin;
    s.serveDelay = snap.serveDelay;
    s.p1Score = snap.p2Score;
    s.p2Score = snap.p1Score;
    s.rally = snap.rally;
    s.bestRally = snap.bestRally;
    s.paused = snap.paused;
    s.winner = snap.winner === 'P1' ? 'P2' : snap.winner === 'P2' ? 'P1' : null;
    s.shotTag = snap.shotTag;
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
      this.enforceMinZShare();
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

    const hitP1 = s.ballVz > 0 && this.checkPaddleHit('P1', prevX, prevZ);
    const hitP2 = !hitP1 && s.ballVz < 0 && this.checkPaddleHit('P2', prevX, prevZ);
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
    this.aiVelX = 0;
    this.aiError = 0;
    this.aiTrick = null;
    this.aiTrackingBall = false;
    this.trailTimer = 0;
    this.p1PrevZ = P1_Z_MAX;
    this.p2PrevZ = -P1_Z_MAX;
    const towardsP1 = this.random() < 0.5;
    return {
      mode,
      difficulty: this.difficulty,
      p1X: 0,
      p1Z: P1_Z_MAX,
      p2X: 0,
      p2Z: -P1_Z_MAX,
      p1Vx: 0,
      p1Vz: 0,
      p2Vx: 0,
      p2Vz: 0,
      ballX: 0,
      ballZ: 0,
      ballVx: 0,
      ballVz: towardsP1 ? 1e-3 : -1e-3,
      spin: 0,
      serveDelay: SERVE_DELAY,
      p1Score: 0,
      p2Score: 0,
      rally: 0,
      bestRally: 0,
      paused: false,
      winner: null,
      shotTag: null,
      predictedX: 0,
      approachingPlayer: false,
      trail: [],
    };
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
    this.aiTrackingBall = false;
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
    this.updatePaddleVelocity('P1', (s.p1X - prevX) / dt, (s.p1Z - prevZ) / dt, dt);
  }

  private moveP2(dt: number, input: TablePongInput): void {
    const s = this.state;
    const prevX = s.p2X;
    const prevZ = s.p2Z;
    this.p2PrevZ = prevZ;
    if (s.mode === 'ai') {
      this.moveAi(dt);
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
    this.updatePaddleVelocity('P2', (s.p2X - prevX) / dt, (s.p2Z - prevZ) / dt, dt);
  }

  private moveAi(dt: number): void {
    const s = this.state;
    const profile = TABLE_AI_PROFILES[this.difficulty];
    const lineZ = s.p2Z + PADDLE_DEPTH / 2 + BALL_R;
    const incoming = s.serveDelay === 0 && s.ballVz < 0;
    const distance = s.ballZ - lineZ;

    let targetX: number;
    if (incoming && distance < profile.reactDistance) {
      if (!this.aiTrackingBall) {
        this.aiTrackingBall = true;
        this.aiError = (this.random() * 2 - 1) * profile.errorRadius;
        if (this.random() < profile.missChance) {
          // A misread: aim so the ball passes just outside the paddle's reach.
          const side = this.aiError >= 0 ? 1 : -1;
          this.aiError = side * (PADDLE_LEN / 2 + BALL_R + 0.03 + this.random() * 0.05);
        }
        const roll = this.random();
        this.aiTrick = roll < profile.trickChance / 2 ? 'smash' : roll < profile.trickChance ? 'curve' : null;
      }
      const crossing = predictCrossingX(s.ballX, s.ballZ, s.ballVx, s.ballVz, lineZ) ?? s.ballX;
      targetX = crossing + this.aiError;
    } else {
      this.aiTrackingBall = false;
      targetX = s.ballX * 0.2;
    }

    // Accelerate towards the target, capped, braking near it.
    const delta = targetX - s.p2X;
    const desired = clamp(delta * 8, -profile.maxSpeed, profile.maxSpeed);
    const maxDv = profile.accel * dt;
    this.aiVelX += clamp(desired - this.aiVelX, -maxDv, maxDv);
    s.p2X = clamp(s.p2X + this.aiVelX * dt, -PADDLE_MAX_X, PADDLE_MAX_X);

    // A trick shot is a short lunge (smash) or sideways sweep (curve) right before contact.
    let homeZ = -P1_Z_MAX;
    if (incoming && this.aiTrick === 'smash' && distance < 0.18) {
      homeZ = -P1_Z_MAX + (0.18 - distance) * 1.4;
    }
    s.p2Z = clamp(homeZ, -P1_Z_MAX, -P1_Z_MIN);
  }

  private updatePaddleVelocity(side: TablePongSide, vx: number, vz: number, dt: number): void {
    const s = this.state;
    const k = 1 - Math.exp(-PADDLE_VEL_SMOOTHING * dt);
    if (side === 'P1') {
      s.p1Vx += (vx - s.p1Vx) * k;
      s.p1Vz += (vz - s.p1Vz) * k;
    } else {
      s.p2Vx += (vx - s.p2Vx) * k;
      s.p2Vz += (vz - s.p2Vz) * k;
    }
  }

  /**
   * Swept contact test in the paddle's frame: the ball's z relative to the paddle face crosses
   * the contact distance this step, and the ball's x is within the paddle's reach.
   */
  private checkPaddleHit(side: TablePongSide, prevBallX: number, prevBallZ: number): boolean {
    const s = this.state;
    const px = side === 'P1' ? s.p1X : s.p2X;
    const pz = side === 'P1' ? s.p1Z : s.p2Z;
    const dir = side === 'P1' ? 1 : -1;
    const contact = PADDLE_DEPTH / 2 + BALL_R;
    const prevPz = side === 'P1' ? this.p1PrevZ : this.p2PrevZ;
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

  private applyHit(side: TablePongSide): void {
    const s = this.state;
    const dir = side === 'P1' ? -1 : 1; // outgoing z direction
    const px = side === 'P1' ? s.p1X : s.p2X;
    let pvx = side === 'P1' ? s.p1Vx : s.p2Vx;
    // Paddle speed towards the rival (positive = pushing forward).
    let push = side === 'P1' ? -s.p1Vz : s.p2Vz;

    if (side === 'P2' && s.mode === 'ai') {
      push = this.aiTrick === 'smash' ? AI_SMASH_PUSH : 0;
      if (this.aiTrick === 'curve') pvx = (this.random() < 0.5 ? -1 : 1) * CURVE_PADDLE_SPEED * 1.3;
      this.aiTrick = null;
      this.aiTrackingBall = false;
    }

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
    if (Math.abs(pvx) > CURVE_PADDLE_SPEED) {
      s.spin = clamp(pvx * SPIN_FROM_SWEEP, -MAX_SPIN, MAX_SPIN);
      s.ballVx += pvx * 0.15;
      if (!tag) tag = 'curve';
    }
    this.enforceMinZShare();
    s.shotTag = tag;
    s.rally += 1;
    s.bestRally = Math.max(s.bestRally, s.rally);
  }

  /** Keeps at least MIN_Z_SHARE of the speed along z so the ball always progresses. */
  private enforceMinZShare(): void {
    const s = this.state;
    const speed = Math.hypot(s.ballVx, s.ballVz);
    if (speed === 0) return;
    const minVz = speed * MIN_Z_SHARE;
    if (Math.abs(s.ballVz) < minVz) {
      const sign = s.ballVz >= 0 ? 1 : -1;
      s.ballVz = sign * minVz;
      s.ballVx = Math.sign(s.ballVx || 1) * Math.sqrt(Math.max(0, speed * speed - minVz * minVz));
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
