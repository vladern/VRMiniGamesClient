import { describe, expect, it } from 'vitest';
import { TetrisEngine } from '../../domain/tetris.engine';
import { buildActivePieceModel, buildNextPieceModel, getOccupiedBounds } from './tetris-vr-model.helper';
import { BOARD_COLS, BOARD_ROWS, PIECE_COLORS, SHAPES } from '../../domain/tetris.constants';
import { TETRIS_GLB_ASSETS } from './tetris-vr-model.constants';
import { createPiece } from '../../domain/tetris-piece';

describe('tetris-vr-model.helper', () => {
  it('has a model for every piece', () => {
    expect(TETRIS_GLB_ASSETS.map((asset) => asset.type).sort()).toEqual(Object.keys(SHAPES).sort());
  });

  it('computes occupied bounds ignoring empty matrix padding', () => {
    expect(getOccupiedBounds(createPiece('bar').matrix)).toEqual({ minRow: 1, maxRow: 1, minCol: 0, maxCol: 2 });
  });

  it('centers active piece model on occupied cells and tracks clockwise rotation', () => {
    const engine = new TetrisEngine('cup', 'corner');
    const initial = buildActivePieceModel(engine.getState().active, 0.22, BOARD_COLS, BOARD_ROWS);
    expect(initial.assetRef).toBe('#blocks-model-cup');
    expect(initial.color).toBe(PIECE_COLORS.cup);
    expect(initial.rotationZ).toBe('0 0 0');
    expect(initial.scale).toBe('0.3300 0.3300 0.3300');

    expect(engine.rotate()).toBe(true);
    const rotated = buildActivePieceModel(engine.getState().active, 0.22, BOARD_COLS, BOARD_ROWS);
    expect(rotated.rotationZ).toBe('0 0 -90');
  });

  it('shows the next piece in its own color', () => {
    expect(buildNextPieceModel('stair', 0.2)).toMatchObject({ color: PIECE_COLORS.stair, scale: '0.3000 0.3000 0.3000' });
  });
});
