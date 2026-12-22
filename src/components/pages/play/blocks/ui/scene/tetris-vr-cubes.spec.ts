import { describe, expect, it } from 'vitest';
import { CRYSTAL_COLOR } from '../../domain/tetris.constants';
import { createEmptyBoard } from '../../domain/tetris-board';
import { createPiece } from '../../domain/tetris-piece';
import { boardCubes, landingMarks, isInDanger } from './tetris-vr-cubes';

describe('tetris VR cubes', () => {
  it('places one cube per locked cell, centred on the board', () => {
    const board = createEmptyBoard();
    board[0][0] = '#ff0000';
    board[15][11] = CRYSTAL_COLOR;
    expect(boardCubes(board, 'b')).toEqual([
      { key: 'b-0-0', position: '-1.375 1.875 0', color: '#ff0000', crystal: false },
      { key: 'b-15-11', position: '1.375 -1.875 0', color: CRYSTAL_COLOR, crystal: true },
    ]);
  });

  it('lights each column of the piece down to its own landing surface', () => {
    const piece = createPiece('stair');
    const marks = landingMarks(piece, 13);
    expect(marks.map((mark) => mark.x)).toEqual([-0.375, -0.125, 0.125]);
    expect(marks.map((mark) => mark.y)).toEqual([-1.75, -2, -2]);
    expect(marks.map((mark) => mark.height)).toEqual([3.25, 3.25, 3.25]);
  });

  it('warns when blocks reach the top five rows', () => {
    const board = createEmptyBoard();
    board[5][3] = '#fff';
    expect(isInDanger(board)).toBe(false);
    board[4][3] = '#fff';
    expect(isInDanger(board)).toBe(true);
  });
});
