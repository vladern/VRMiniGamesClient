export type PongMode = 'ai' | '2p';
export type PongAiDifficulty = 'chill' | 'arcade' | 'pro';

export interface AiProfile2d {
  maxSpeed: number;
  accel: number;
  reactX: number;
  errorRange: number;
  wallLagSeconds: number;
}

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
