import type { PongMatchMeta } from '../../domain/pong.types';

/** The parts of the 3D scene that react to the game. */
export interface VolleyStage {
  showShockwave: (x: number, z: number, color: string, now: number) => void;
  cheer: (amount: number, isRivalPoint: boolean) => void;
}

export interface Callout {
  text: string;
  color: string;
}

export type Totals = Pick<PongMatchMeta, 'p1Score' | 'p2Score'> & { rally: number };
