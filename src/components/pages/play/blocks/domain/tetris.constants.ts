import type { PieceType } from './tetris.types';

export const BOARD_COLS = 12;
export const BOARD_ROWS = 16;

export const PIECE_COLORS: Record<PieceType, string> = {
  bar: '#ff2e97',
  corner: '#00f5d4',
  cross: '#9b5de5',
  cup: '#ffb703',
  stair: '#fb5607',
  flagLeft: '#3a86ff',
  flagRight: '#06d6a0',
};

/** Pieces of three and five cubes, in square matrices so they turn in place. */
export const SHAPES: Record<PieceType, number[][]> = {
  bar: [
    [0, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  corner: [
    [1, 0],
    [1, 1],
  ],
  cross: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 1, 0],
  ],
  cup: [
    [1, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  stair: [
    [1, 0, 0],
    [1, 1, 0],
    [0, 1, 1],
  ],
  flagLeft: [
    [1, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  flagRight: [
    [0, 1, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

/** One bag. The small pieces come three times: without them the big ones cannot be packed for long. */
export const BAG: readonly PieceType[] = [
  'bar',
  'bar',
  'bar',
  'corner',
  'corner',
  'corner',
  'cross',
  'cup',
  'stair',
  'flagLeft',
  'flagRight',
];

export const CRYSTAL_COLOR = '#d6f6ff';
/** Points for clearing one, two or three rows at once. No piece is taller than three. */
export const LINE_POINTS = [0, 100, 300, 600];

/** One letter per color, to send a board to the rival. */
export const COLOR_TO_CODE: Record<string, string> = {
  [PIECE_COLORS.bar]: 'B',
  [PIECE_COLORS.corner]: 'C',
  [PIECE_COLORS.cross]: 'X',
  [PIECE_COLORS.cup]: 'U',
  [PIECE_COLORS.stair]: 'W',
  [PIECE_COLORS.flagLeft]: 'F',
  [PIECE_COLORS.flagRight]: 'R',
  [CRYSTAL_COLOR]: 'K',
};

export const CODE_TO_COLOR: Record<string, string> = Object.fromEntries(
  Object.entries(COLOR_TO_CODE).map(([color, code]) => [code, color])
);
