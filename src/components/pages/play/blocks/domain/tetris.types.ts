export type PieceType = 'bar' | 'corner' | 'cross' | 'cup' | 'stair' | 'flagLeft' | 'flagRight';

export interface ActivePiece {
  type: PieceType;
  matrix: number[][];
  x: number;
  y: number;
  color: string;
  rotation: 0 | 1 | 2 | 3;
}

export interface TetrisState {
  board: (string | null)[][];
  active: ActivePiece;
  nextType: PieceType;
  score: number;
  lines: number;
  level: number;
  /** Full rows that burst in the next fall. Until then no piece is in play. */
  clearing: number[];
  gameOver: boolean;
  paused: boolean;
}
