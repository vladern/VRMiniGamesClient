import type { ActivePiece, PieceType } from './tetris.types';
import { BOARD_COLS, PIECE_COLORS, SHAPES } from './tetris.constants';

export function cloneMatrix(matrix: number[][]): number[][] {
  return matrix.map((row) => [...row]);
}

export function rotateMatrixCW(matrix: number[][]): number[][] {
  const n = matrix.length;
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => matrix[n - 1 - c][r]));
}

export function rotateMatrixCCW(matrix: number[][]): number[][] {
  return rotateMatrixCW(rotateMatrixCW(rotateMatrixCW(matrix)));
}

export function createPiece(type: PieceType): ActivePiece {
  const matrix = cloneMatrix(SHAPES[type]);
  return {
    type,
    matrix,
    x: Math.floor((BOARD_COLS - matrix[0].length) / 2),
    y: 0,
    color: PIECE_COLORS[type],
    rotation: 0,
  };
}
