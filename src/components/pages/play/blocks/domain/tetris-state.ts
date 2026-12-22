import { createEmptyBoard } from './tetris-board';
import { createPiece } from './tetris-piece';
import type { PieceType, TetrisState } from './tetris.types';

export function createTetrisState(first: PieceType, nextType: PieceType): TetrisState {
  return {
    board: createEmptyBoard(),
    active: createPiece(first),
    nextType,
    score: 0,
    lines: 0,
    level: 1,
    clearing: [],
    gameOver: false,
    paused: false,
  };
}
