import { describe, expect, it } from 'vitest';
import { TetrisEngine } from '../../domain/tetris.engine';
import { buildActivePieceModel, buildNextPieceModel, getOccupiedBounds } from './tetris-vr-model.helper';
import { BOARD_COLS, BOARD_ROWS, PIECE_COLORS } from '../../domain/tetris.constants';
import { TETRIS_GLB_ASSETS } from './tetris-vr-model.constants';
import { createPiece } from '../../domain/tetris-piece';

describe('tetris-vr-model.helper', () => {
  it('defines GLB assets for all 7 standard tetrominoes', () => {
    expect(TETRIS_GLB_ASSETS).toHaveLength(7);
    const types = TETRIS_GLB_ASSETS.map((a) => a.type).sort();
    expect(types).toEqual(['I', 'J', 'L', 'O', 'S', 'T', 'Z']);
    for (const asset of TETRIS_GLB_ASSETS) {
      expect(asset.src).toMatch(/^\/models\/tetris\/pieza-[A-Za-z]+\.glb$/);
    }
  });

  it('computes occupied bounds ignoring empty matrix padding', () => {
    const pieceI = createPiece('I');
    expect(getOccupiedBounds(pieceI.matrix)).toEqual({
      minRow: 1,
      maxRow: 1,
      minCol: 0,
      maxCol: 3,
    });
  });

  it('centers active piece model on occupied cells and tracks clockwise rotation', () => {
    const engine = new TetrisEngine('T', 'O');
    const initial = buildActivePieceModel(engine.getState().active, 0.22, BOARD_COLS, BOARD_ROWS);
    expect(initial.assetRef).toBe('#tetris-model-T');
    expect(initial.color).toBe(PIECE_COLORS.T);
    expect(initial.rotationZ).toBe('0 0 0');
    expect(initial.flipRotation).toBe('0 0 0');
    expect(initial.scale).toBe('0.3300 0.3300 0.3300');

    expect(engine.rotate()).toBe(true);
    const rotated = buildActivePieceModel(engine.getState().active, 0.22, BOARD_COLS, BOARD_ROWS);
    expect(rotated.rotationZ).toBe('0 0 -90');
  });

  it('applies Y-flip to J and Z models so silhouettes match the engine', () => {
    const jNext = buildNextPieceModel('J', 0.185);
    const zNext = buildNextPieceModel('Z', 0.185);
    const lNext = buildNextPieceModel('L', 0.185);

    expect(jNext.flipRotation).toBe('0 180 0');
    expect(jNext.color).toBe(PIECE_COLORS.J);
    expect(zNext.flipRotation).toBe('0 180 0');
    expect(lNext.flipRotation).toBe('0 0 0');
  });
});
