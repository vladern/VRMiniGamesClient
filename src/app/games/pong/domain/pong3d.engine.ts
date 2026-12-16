import type { PongAiDifficulty, PongMatchMeta, PongMode } from './pong.engine';

export const TUNNEL_HALF_W = 2.1;
export const TUNNEL_HALF_H = 1.25;
export const PLAYER_Z = -2.2;
export const OPPONENT_Z = -10.2;
export const PADDLE_3D_W = 1.06;
export const PADDLE_3D_H = 0.72;
export const BALL_3D_RADIUS = 0.18;
export const WIN_SCORE_3D = 7;

export interface AiProfile3d {
  maxSpeed: number;
  accel: number;
  reactZ: number;
  wallLagSeconds: number;
  errorRadius: number;
  returnCenterFactor: number;
}

export const AI_DIFFICULTY_PROFILES_3D: Record<PongAiDifficulty, AiProfile3d> = {
  chill: { maxSpeed: 1.25, accel: 4.5, reactZ: -5.8, wallLagSeconds: 0.28, errorRadius: 0.45, returnCenterFactor: 0.12 },
  arcade: { maxSpeed: 1.65, accel: 6.5, reactZ: -5.0, wallLagSeconds: 0.20, errorRadius: 0.30, returnCenterFactor: 0.20 },
  pro: { maxSpeed: 2.45, accel: 10.5, reactZ: -3.6, wallLagSeconds: 0.10, errorRadius: 0.14, returnCenterFactor: 0.32 },
};

const PADDLE_SPEED_3D = 4.6;
const BASE_VZ = 5.4;
const MAX_VZ = 10.6;
const TRAIL_LEN = 6;

export interface Pong3dInput {
  p1Left?: boolean;
  p1Right?: boolean;
  p1Up?: boolean;
  p1Down?: boolean;
  p2Left?: boolean;
  p2Right?: boolean;
  p2Up?: boolean;
  p2Down?: boolean;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Pong3dShotTag = 'curve' | 'smash' | null;

export interface Pong3dImpactEvent {
  type: 'paddle-p1' | 'paddle-p2' | 'wall' | 'score-p1' | 'score-p2';
  x: number;
  y: number;
  z: number;
  rally: number;
  shotTag?: Pong3dShotTag;
}

export interface Pong3dSnapshot {
  p1X: number;
  p1Y: number;
  p2X: number;
  p2Y: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  paused: boolean;
  winner: 'P1' | 'P2' | null;
  spinX?: number;
  spinY?: number;
  shotTag?: Pong3dShotTag;
}

export interface Pong3dState {
  mode: PongMode;
  difficulty: PongAiDifficulty;
  p1X: number;
  p1Y: number;
  p2X: number;
  p2Y: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  spinX: number;
  spinY: number;
  serveDelay: number;
  shotTag: Pong3dShotTag;
  predictedX: number;
  predictedY: number;
  approachingPlayer: boolean;
  lockedOnTarget: boolean;
  trail: Vec3[];
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  paused: boolean;
  winner: 'P1' | 'P2' | null;
}

function reflectAxis(pos: number, vel: number, dt: number, limit: number): number {
  if (limit <= 0) return 0;
  let projected = pos + vel * dt;
  let guard = 0;
  while ((projected > limit || projected < -limit) && guard++ < 6) {
    if (projected > limit) projected = 2 * limit - projected;
    if (projected < -limit) projected = -2 * limit - projected;
  }
  return Math.max(-limit, Math.min(limit, projected));
}

export class Pong3dEngine {
  private state: Pong3dState;
  private currentDifficulty: PongAiDifficulty = 'arcade';
  private pointerTarget: { x: number; y: number } | null = null;
  private trailTimer = 0;
  private p1Vx = 0;
  private p1Vy = 0;
  private aiVelX = 0;
  private aiVelY = 0;
  private aiOffsetX = 0;
  private aiOffsetY = 0;
  private aiWallLagTimer = 0;

  constructor(mode: PongMode = 'ai') {
    this.state = this.createInitialState(mode);
  }

  getState(): Pong3dState {
    return this.state;
  }

  setDifficulty(difficulty: PongAiDifficulty): void {
    this.currentDifficulty = difficulty;
    this.state.difficulty = difficulty;
  }

  setMode(mode: PongMode): void {
    this.state = this.createInitialState(mode);
    this.pointerTarget = null;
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

  getSnapshot(): Pong3dSnapshot {
    const st = this.state;
    return {
      p1X: st.p1X,
      p1Y: st.p1Y,
      p2X: st.p2X,
      p2Y: st.p2Y,
      ballX: st.ballX,
      ballY: st.ballY,
      ballZ: st.ballZ,
      ballVx: st.ballVx,
      ballVy: st.ballVy,
      ballVz: st.ballVz,
      p1Score: st.p1Score,
      p2Score: st.p2Score,
      rally: st.rally,
      bestRally: st.bestRally,
      paused: st.paused,
      winner: st.winner,
      spinX: st.spinX,
      spinY: st.spinY,
      shotTag: st.shotTag,
    };
  }

  setOpponentPaddle(x: number, y: number): void {
    const maxPaddleX = TUNNEL_HALF_W - PADDLE_3D_W / 2;
    const maxPaddleY = TUNNEL_HALF_H - PADDLE_3D_H / 2;
    this.state.p2X = Math.max(-maxPaddleX, Math.min(maxPaddleX, x));
    this.state.p2Y = Math.max(-maxPaddleY, Math.min(maxPaddleY, y));
  }

  stepLocalPaddle(dtSeconds: number, input: Pong3dInput): void {
    if (this.state.paused || this.state.winner) return;
    const dt = Math.min(Math.max(0, dtSeconds), 0.05);
    const maxPaddleX = TUNNEL_HALF_W - PADDLE_3D_W / 2;
    const maxPaddleY = TUNNEL_HALF_H - PADDLE_3D_H / 2;
    const hasKeyP1 = Boolean(input.p1Left || input.p1Right || input.p1Up || input.p1Down);
    if (hasKeyP1) {
      this.pointerTarget = null;
      if (input.p1Left) this.state.p1X -= PADDLE_SPEED_3D * dt;
      if (input.p1Right) this.state.p1X += PADDLE_SPEED_3D * dt;
      if (input.p1Up) this.state.p1Y += PADDLE_SPEED_3D * dt;
      if (input.p1Down) this.state.p1Y -= PADDLE_SPEED_3D * dt;
    } else if (this.pointerTarget) {
      const blend = Math.min(1, dt * 18);
      this.state.p1X += (this.pointerTarget.x - this.state.p1X) * blend;
      this.state.p1Y += (this.pointerTarget.y - this.state.p1Y) * blend;
    }
    this.state.p1X = Math.max(-maxPaddleX, Math.min(maxPaddleX, this.state.p1X));
    this.state.p1Y = Math.max(-maxPaddleY, Math.min(maxPaddleY, this.state.p1Y));
  }

  applyMirroredHostSnapshot(hostSnap: Pong3dSnapshot): void {
    const wallLimitX = TUNNEL_HALF_W - BALL_3D_RADIUS;
    const wallLimitY = TUNNEL_HALF_H - BALL_3D_RADIUS;
    const hitHalfW = PADDLE_3D_W / 2 + BALL_3D_RADIUS * 0.85;
    const hitHalfH = PADDLE_3D_H / 2 + BALL_3D_RADIUS * 0.85;

    this.state.p2X = -hostSnap.p1X;
    this.state.p2Y = hostSnap.p1Y;
    this.state.ballX = -hostSnap.ballX;
    this.state.ballY = hostSnap.ballY;
    this.state.ballZ = PLAYER_Z + OPPONENT_Z - hostSnap.ballZ;
    this.state.ballVx = -hostSnap.ballVx;
    this.state.ballVy = hostSnap.ballVy;
    this.state.ballVz = -hostSnap.ballVz;
    this.state.p1Score = hostSnap.p2Score;
    this.state.p2Score = hostSnap.p1Score;
    this.state.rally = hostSnap.rally;
    this.state.bestRally = Math.max(this.state.bestRally, hostSnap.bestRally);
    this.state.paused = hostSnap.paused;
    this.state.winner = hostSnap.winner === 'P1' ? 'P2' : hostSnap.winner === 'P2' ? 'P1' : null;
    if (typeof hostSnap.spinX === 'number') this.state.spinX = -hostSnap.spinX;
    if (typeof hostSnap.spinY === 'number') this.state.spinY = hostSnap.spinY;
    if (hostSnap.shotTag !== undefined) this.state.shotTag = hostSnap.shotTag ?? null;

    this.state.approachingPlayer = this.state.ballVz > 0;
    if (this.state.ballVz > 0.01) {
      const timeToPlane = Math.max(0, (PLAYER_Z - BALL_3D_RADIUS - this.state.ballZ) / this.state.ballVz);
      this.state.predictedX = reflectAxis(this.state.ballX, this.state.ballVx, timeToPlane, wallLimitX);
      this.state.predictedY = reflectAxis(this.state.ballY, this.state.ballVy, timeToPlane, wallLimitY);
      this.state.lockedOnTarget =
        Math.abs(this.state.predictedX - this.state.p1X) <= hitHalfW * 0.9 &&
        Math.abs(this.state.predictedY - this.state.p1Y) <= hitHalfH * 0.9;
    } else {
      this.state.predictedX = this.state.ballX;
      this.state.predictedY = this.state.ballY;
      this.state.lockedOnTarget = false;
    }

    this.state.trail.unshift({
      x: this.state.ballX,
      y: this.state.ballY,
      z: this.state.ballZ,
    });
    if (this.state.trail.length > TRAIL_LEN) {
      this.state.trail.length = TRAIL_LEN;
    }
  }

  togglePause(): void {
    if (!this.state.winner) {
      this.state.paused = !this.state.paused;
    }
  }

  setPointerTarget(x: number, y: number): void {
    const maxX = TUNNEL_HALF_W - PADDLE_3D_W / 2;
    const maxY = TUNNEL_HALF_H - PADDLE_3D_H / 2;
    this.pointerTarget = {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  clearPointerTarget(): void {
    this.pointerTarget = null;
  }

  step(dtSeconds: number, input: Pong3dInput): Pong3dImpactEvent[] {
    const events: Pong3dImpactEvent[] = [];
    if (this.state.paused || this.state.winner) return events;

    const dt = Math.min(Math.max(0, dtSeconds), 0.05);
    const maxPaddleX = TUNNEL_HALF_W - PADDLE_3D_W / 2;
    const maxPaddleY = TUNNEL_HALF_H - PADDLE_3D_H / 2;

    const prevP1X = this.state.p1X;
    const prevP1Y = this.state.p1Y;
    const hasKeyP1 = Boolean(input.p1Left || input.p1Right || input.p1Up || input.p1Down);
    if (hasKeyP1) {
      this.pointerTarget = null;
      if (input.p1Left) this.state.p1X -= PADDLE_SPEED_3D * dt;
      if (input.p1Right) this.state.p1X += PADDLE_SPEED_3D * dt;
      if (input.p1Up) this.state.p1Y += PADDLE_SPEED_3D * dt;
      if (input.p1Down) this.state.p1Y -= PADDLE_SPEED_3D * dt;
    } else if (this.pointerTarget) {
      const blend = Math.min(1, dt * 18);
      this.state.p1X += (this.pointerTarget.x - this.state.p1X) * blend;
      this.state.p1Y += (this.pointerTarget.y - this.state.p1Y) * blend;
    }
    this.state.p1X = Math.max(-maxPaddleX, Math.min(maxPaddleX, this.state.p1X));
    this.state.p1Y = Math.max(-maxPaddleY, Math.min(maxPaddleY, this.state.p1Y));
    if (dt > 0) {
      const rawVx = (this.state.p1X - prevP1X) / dt;
      const rawVy = (this.state.p1Y - prevP1Y) / dt;
      this.p1Vx = this.p1Vx * 0.45 + rawVx * 0.55;
      this.p1Vy = this.p1Vy * 0.45 + rawVy * 0.55;
    }

    if (this.state.mode === '2p') {
      if (input.p2Left) this.state.p2X -= PADDLE_SPEED_3D * dt;
      if (input.p2Right) this.state.p2X += PADDLE_SPEED_3D * dt;
      if (input.p2Up) this.state.p2Y += PADDLE_SPEED_3D * dt;
      if (input.p2Down) this.state.p2Y -= PADDLE_SPEED_3D * dt;
    } else {
      this.stepAiPaddle(dt);
    }
    this.state.p2X = Math.max(-maxPaddleX, Math.min(maxPaddleX, this.state.p2X));
    this.state.p2Y = Math.max(-maxPaddleY, Math.min(maxPaddleY, this.state.p2Y));

    if (this.state.serveDelay > 0) {
      this.state.serveDelay = Math.max(0, this.state.serveDelay - dt);
      this.state.approachingPlayer = this.state.ballVz > 0;
      this.state.predictedX = this.state.ballX;
      this.state.predictedY = this.state.ballY;
      this.state.lockedOnTarget = false;
      return events;
    }

    // Apply Magnus curve spin mid-flight and integrate ball position
    this.state.ballVx += this.state.spinX * dt * 1.35;
    this.state.ballVy += this.state.spinY * dt * 1.15;
    const spinDecay = Math.max(0, 1 - dt * 0.85);
    this.state.spinX *= spinDecay;
    this.state.spinY *= spinDecay;

    this.state.ballX += this.state.ballVx * dt;
    this.state.ballY += this.state.ballVy * dt;
    this.state.ballZ += this.state.ballVz * dt;

    const wallLimitX = TUNNEL_HALF_W - BALL_3D_RADIUS;
    const wallLimitY = TUNNEL_HALF_H - BALL_3D_RADIUS;
    let bouncedWall = false;

    if (this.state.ballX > wallLimitX) {
      this.state.ballX = wallLimitX;
      this.state.ballVx = -Math.abs(this.state.ballVx);
      bouncedWall = true;
    } else if (this.state.ballX < -wallLimitX) {
      this.state.ballX = -wallLimitX;
      this.state.ballVx = Math.abs(this.state.ballVx);
      bouncedWall = true;
    }

    if (this.state.ballY > wallLimitY) {
      this.state.ballY = wallLimitY;
      this.state.ballVy = -Math.abs(this.state.ballVy);
      bouncedWall = true;
    } else if (this.state.ballY < -wallLimitY) {
      this.state.ballY = -wallLimitY;
      this.state.ballVy = Math.abs(this.state.ballVy);
      bouncedWall = true;
    }

    if (bouncedWall) {
      this.state.spinX *= 0.55;
      this.state.spinY *= 0.55;
      if (this.state.mode === 'ai') {
        this.aiWallLagTimer = AI_DIFFICULTY_PROFILES_3D[this.state.difficulty].wallLagSeconds;
      }
      events.push({
        type: 'wall',
        x: this.state.ballX,
        y: this.state.ballY,
        z: this.state.ballZ,
        rally: this.state.rally,
      });
    }

    const hitHalfW = PADDLE_3D_W / 2 + BALL_3D_RADIUS * 0.85;
    const hitHalfH = PADDLE_3D_H / 2 + BALL_3D_RADIUS * 0.85;

    // Front P1 energy racket collision (Z = PLAYER_Z = -2.2)
    if (
      this.state.ballVz > 0 &&
      this.state.ballZ + BALL_3D_RADIUS >= PLAYER_Z - 0.08 &&
      this.state.ballZ - BALL_3D_RADIUS <= PLAYER_Z + 0.32 &&
      Math.abs(this.state.ballX - this.state.p1X) <= hitHalfW &&
      Math.abs(this.state.ballY - this.state.p1Y) <= hitHalfH
    ) {
      const normX = (this.state.ballX - this.state.p1X) / hitHalfW;
      const normY = (this.state.ballY - this.state.p1Y) / hitHalfH;
      const spinX = Math.max(-2.6, Math.min(2.6, this.p1Vx * 0.52));
      const spinY = Math.max(-1.8, Math.min(1.8, this.p1Vy * 0.42));
      const isCurve = Math.hypot(this.p1Vx, this.p1Vy) >= 2.0 && Math.hypot(spinX, spinY) >= 1.1;
      const isSmash = !isCurve && (Math.hypot(normX, normY) >= 0.72 || Math.abs(this.state.ballVz) >= 7.2);
      const speedMult = isSmash ? 1.09 : 1.055;
      const nextVz = Math.min(MAX_VZ, Math.abs(this.state.ballVz) * speedMult);

      this.state.ballZ = PLAYER_Z - BALL_3D_RADIUS - 0.09;
      this.state.ballVz = -nextVz;
      this.state.ballVx = normX * 4.7;
      this.state.ballVy = normY * 3.3;
      this.state.spinX = spinX;
      this.state.spinY = spinY;
      this.state.shotTag = isCurve ? 'curve' : isSmash ? 'smash' : null;
      this.refreshAiTargetError();
      this.incrementRally();
      events.push({
        type: 'paddle-p1',
        x: this.state.ballX,
        y: this.state.ballY,
        z: PLAYER_Z,
        rally: this.state.rally,
        shotTag: this.state.shotTag,
      });
    }

    // Far AI / P2 paddle collision (Z = OPPONENT_Z = -10.2)
    // AI uses slightly tighter hitbox so edge/corner shots reward player placement; 2P stays strictly symmetrical
    const oppHitHalfW = this.state.mode === 'ai' ? PADDLE_3D_W / 2 + BALL_3D_RADIUS * 0.5 : hitHalfW;
    const oppHitHalfH = this.state.mode === 'ai' ? PADDLE_3D_H / 2 + BALL_3D_RADIUS * 0.5 : hitHalfH;
    if (
      this.state.ballVz < 0 &&
      this.state.ballZ - BALL_3D_RADIUS <= OPPONENT_Z + 0.08 &&
      this.state.ballZ + BALL_3D_RADIUS >= OPPONENT_Z - 0.32 &&
      Math.abs(this.state.ballX - this.state.p2X) <= oppHitHalfW &&
      Math.abs(this.state.ballY - this.state.p2Y) <= oppHitHalfH
    ) {
      const normX = (this.state.ballX - this.state.p2X) / oppHitHalfW;
      const normY = (this.state.ballY - this.state.p2Y) / oppHitHalfH;
      const nextVz = Math.min(MAX_VZ, Math.abs(this.state.ballVz) * 1.045);
      this.state.ballZ = OPPONENT_Z + BALL_3D_RADIUS + 0.09;
      this.state.ballVz = nextVz;
      this.state.ballVx = normX * 3.8;
      this.state.ballVy = normY * 2.7;
      this.state.spinX *= 0.25;
      this.state.spinY *= 0.25;
      this.state.shotTag = null;
      this.incrementRally();
      events.push({
        type: 'paddle-p2',
        x: this.state.ballX,
        y: this.state.ballY,
        z: OPPONENT_Z,
        rally: this.state.rally,
      });
    }

    // Scoring checks past front or back court boundary
    if (this.state.ballZ > PLAYER_Z + 0.28) {
      const hitX = this.state.ballX;
      const hitY = this.state.ballY;
      this.state.p2Score++;
      this.state.rally = 0;
      events.push({ type: 'score-p2', x: hitX, y: hitY, z: PLAYER_Z, rally: 0 });
      if (this.state.p2Score >= WIN_SCORE_3D) {
        this.state.winner = 'P2';
      } else {
        this.serve(-1);
      }
    } else if (this.state.ballZ < OPPONENT_Z - 0.28) {
      const hitX = this.state.ballX;
      const hitY = this.state.ballY;
      this.state.p1Score++;
      this.state.rally = 0;
      events.push({ type: 'score-p1', x: hitX, y: hitY, z: OPPONENT_Z, rally: 0 });
      if (this.state.p1Score >= WIN_SCORE_3D) {
        this.state.winner = 'P1';
      } else {
        this.serve(1);
      }
    }

    // Update predicted landing reticle + lock-on state when ball approaches player
    this.state.approachingPlayer = this.state.ballVz > 0;
    if (this.state.ballVz > 0.01) {
      const timeToPlane = Math.max(0, (PLAYER_Z - BALL_3D_RADIUS - this.state.ballZ) / this.state.ballVz);
      this.state.predictedX = reflectAxis(this.state.ballX, this.state.ballVx, timeToPlane, wallLimitX);
      this.state.predictedY = reflectAxis(this.state.ballY, this.state.ballVy, timeToPlane, wallLimitY);
      this.state.lockedOnTarget =
        Math.abs(this.state.predictedX - this.state.p1X) <= hitHalfW * 0.9 &&
        Math.abs(this.state.predictedY - this.state.p1Y) <= hitHalfH * 0.9;
    } else {
      this.state.predictedX = this.state.ballX;
      this.state.predictedY = this.state.ballY;
      this.state.lockedOnTarget = false;
    }

    // Update 3D comet trail
    this.trailTimer += dt;
    if (this.trailTimer >= 0.022) {
      this.trailTimer = 0;
      this.state.trail.unshift({
        x: this.state.ballX,
        y: this.state.ballY,
        z: this.state.ballZ,
      });
      if (this.state.trail.length > TRAIL_LEN) {
        this.state.trail.length = TRAIL_LEN;
      }
    }

    return events;
  }

  private stepAiPaddle(dt: number): void {
    this.aiWallLagTimer = Math.max(0, this.aiWallLagTimer - dt);
    const profile = AI_DIFFICULTY_PROFILES_3D[this.state.difficulty];
    const chasing = this.state.ballVz < 0 && this.state.ballZ <= profile.reactZ;

    let targetX = this.state.ballX * profile.returnCenterFactor;
    let targetY = this.state.ballY * profile.returnCenterFactor;
    if (chasing) {
      if (this.aiWallLagTimer > 0) {
        // Hold current aim briefly right after a wall bank shot
        targetX = this.state.p2X;
        targetY = this.state.p2Y;
      } else {
        targetX = this.state.ballX + this.aiOffsetX;
        targetY = this.state.ballY + this.aiOffsetY;
      }
    }

    const dx = targetX - this.state.p2X;
    const dy = targetY - this.state.p2Y;
    const dist = Math.hypot(dx, dy);
    const cap = chasing ? profile.maxSpeed : profile.maxSpeed * 0.55;
    let desiredVx = 0;
    let desiredVy = 0;
    if (dist > 0.04) {
      const speed = Math.min(cap, dist * 6.5);
      desiredVx = (dx / dist) * speed;
      desiredVy = (dy / dist) * speed;
    }

    const dvx = desiredVx - this.aiVelX;
    const dvy = desiredVy - this.aiVelY;
    const dvLen = Math.hypot(dvx, dvy);
    const maxDv = profile.accel * dt;
    if (dvLen > maxDv && dvLen > 0) {
      this.aiVelX += (dvx / dvLen) * maxDv;
      this.aiVelY += (dvy / dvLen) * maxDv;
    } else {
      this.aiVelX = desiredVx;
      this.aiVelY = desiredVy;
    }

    const velLen = Math.hypot(this.aiVelX, this.aiVelY);
    if (velLen > cap && velLen > 0) {
      this.aiVelX = (this.aiVelX / velLen) * cap;
      this.aiVelY = (this.aiVelY / velLen) * cap;
    }

    this.state.p2X += this.aiVelX * dt;
    this.state.p2Y += this.aiVelY * dt;
  }

  private refreshAiTargetError(): void {
    const err = AI_DIFFICULTY_PROFILES_3D[this.state.difficulty].errorRadius;
    const fatigue = Math.min(1.35, 1 + this.state.rally * 0.03);
    this.aiOffsetX = (Math.random() * 2 - 1) * err * fatigue;
    this.aiOffsetY = (Math.random() * 2 - 1) * err * fatigue;
  }

  private incrementRally(): void {
    this.state.rally++;
    if (this.state.rally > this.state.bestRally) {
      this.state.bestRally = this.state.rally;
    }
  }

  private serve(zDirection: 1 | -1): void {
    const midZ = (PLAYER_Z + OPPONENT_Z) / 2;
    this.state.ballX = 0;
    this.state.ballY = 0.1;
    this.state.ballZ = midZ;
    this.state.ballVx = 1.4 * (this.state.p1Score % 2 === 0 ? 1 : -1);
    this.state.ballVy = 0.85 * (this.state.p2Score % 2 === 0 ? 1 : -1);
    this.state.ballVz = BASE_VZ * zDirection;
    this.state.spinX = 0;
    this.state.spinY = 0;
    this.state.shotTag = null;
    this.state.serveDelay = 0.55;
    this.aiVelX = 0;
    this.aiVelY = 0;
    this.aiOffsetX = 0;
    this.aiOffsetY = 0;
    this.aiWallLagTimer = 0;
    this.state.trail = Array.from({ length: TRAIL_LEN }, () => ({ x: 0, y: 0.1, z: midZ }));
  }

  private createInitialState(mode: PongMode): Pong3dState {
    const midZ = (PLAYER_Z + OPPONENT_Z) / 2;
    this.p1Vx = 0;
    this.p1Vy = 0;
    this.aiVelX = 0;
    this.aiVelY = 0;
    this.aiOffsetX = 0;
    this.aiOffsetY = 0;
    this.aiWallLagTimer = 0;
    // Serve toward AI first so player immediately watches ball travel in 3D & bounce back!
    return {
      mode,
      difficulty: this.currentDifficulty,
      p1X: 0,
      p1Y: 0,
      p2X: 0,
      p2Y: 0,
      ballX: 0,
      ballY: 0.1,
      ballZ: midZ,
      ballVx: 1.35,
      ballVy: 0.85,
      ballVz: -BASE_VZ,
      spinX: 0,
      spinY: 0,
      serveDelay: 0,
      shotTag: null,
      predictedX: 0,
      predictedY: 0,
      approachingPlayer: false,
      lockedOnTarget: false,
      trail: Array.from({ length: TRAIL_LEN }, () => ({ x: 0, y: 0.1, z: midZ })),
      p1Score: 0,
      p2Score: 0,
      rally: 0,
      bestRally: 0,
      paused: false,
      winner: null,
    };
  }
}
