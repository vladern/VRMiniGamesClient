import { describe, expect, it } from 'vitest';
import { createEmptyBoard } from '../../domain/tetris-board';
import { createPiece } from '../../domain/tetris-piece';
import { boardCubes, ghostCubes, isInDanger } from './tetris-vr-cubes';

describe('tetris VR cubes', () => {
  it('places one cube per locked cell, centred on the board', () => {
    const board = createEmptyBoard();
    board[0][0] = '#ff0000';
    board[19][9] = '#00ff00';
    expect(boardCubes(board, 'b')).toEqual([
      { key: 'b-0-0', position: '-0.990 2.090 0', color: '#ff0000' },
      { key: 'b-19-9', position: '0.990 -2.090 0', color: '#00ff00' },
    ]);
  });

  it('draws the ghost with the cells of the piece', () => {
    const piece = createPiece('O');
    const cubes = ghostCubes(piece, 18);
    expect(cubes).toHaveLength(4);
    expect(cubes[0]).toEqual({ key: 'g-0-0', position: '-0.110 -1.870 -0.05', color: piece.color });
  });

  it('warns when blocks reach the top five rows', () => {
    const board = createEmptyBoard();
    board[5][3] = '#fff';
    expect(isInDanger(board)).toBe(false);
    board[4][3] = '#fff';
    expect(isInDanger(board)).toBe(true);
  });
});
