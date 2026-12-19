export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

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
  gameOver: boolean;
  paused: boolean;
}
