import { describe, expect, it } from 'vitest';
import { buildNextPieceModel, getOccupiedBounds } from './tetris-vr-model.helper';
import { PIECE_COLORS, SHAPES } from '../../domain/tetris.constants';
import { TETRIS_GLB_ASSETS } from './tetris-vr-model.constants';
import { createPiece } from '../../domain/tetris-piece';

describe('tetris-vr-model.helper', () => {
  it('has a model for every piece', () => {
    expect(TETRIS_GLB_ASSETS.map((asset) => asset.type).sort()).toEqual(Object.keys(SHAPES).sort());
  });

  it('computes occupied bounds ignoring empty matrix padding', () => {
    expect(getOccupiedBounds(createPiece('bar').matrix)).toEqual({ minRow: 1, maxRow: 1, minCol: 0, maxCol: 2 });
  });

  it('shows the next piece in its own color', () => {
    expect(buildNextPieceModel('stair', 0.2)).toMatchObject({ color: PIECE_COLORS.stair, scale: '0.3000 0.3000 0.3000' });
  });
});
