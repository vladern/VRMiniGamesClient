import type { PongAiDifficulty, PongMode } from './pong.types';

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
