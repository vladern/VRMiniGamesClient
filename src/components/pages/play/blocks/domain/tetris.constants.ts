import type { PieceType } from './tetris.types';

export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;

export const PIECE_COLORS: Record<PieceType, string> = {
  I: '#00f5d4',
  O: '#ffb703',
  T: '#9b5de5',
  S: '#06d6a0',
  Z: '#ff2e97',
  J: '#3a86ff',
  L: '#fb5607',
};

export const SHAPES: Record<PieceType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

export const ALL_TYPES: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
export const GARBAGE_COLOR = '#64748b';
export const LINE_POINTS = [0, 100, 300, 500, 800];

export const COLOR_TO_CODE: Record<string, string> = {
  [PIECE_COLORS.I]: 'I',
  [PIECE_COLORS.O]: 'O',
  [PIECE_COLORS.T]: 'T',
  [PIECE_COLORS.S]: 'S',
  [PIECE_COLORS.Z]: 'Z',
  [PIECE_COLORS.J]: 'J',
  [PIECE_COLORS.L]: 'L',
  [GARBAGE_COLOR]: 'G',
};

export const CODE_TO_COLOR: Record<string, string> = Object.fromEntries(
  Object.entries(COLOR_TO_CODE).map(([color, code]) => [code, color])
);
