import type { PongAiDifficulty, PongMode } from './pong.types';
import { P1_Z_MAX, SERVE_DELAY } from './table-pong.constants';
import type { TablePongSnapshot, TablePongState } from './table-pong.types';

export function createTablePongState(mode: PongMode, difficulty: PongAiDifficulty, towardsP1: boolean): TablePongState {
  return {
    mode,
    difficulty,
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

/** What the host sends to the guest. */
export function toSnapshot(s: TablePongState): TablePongSnapshot {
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

/** Copies the host's snapshot turned around, so the guest sits at the near end. */
export function copyMirrored(snap: TablePongSnapshot, s: TablePongState): void {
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
}
