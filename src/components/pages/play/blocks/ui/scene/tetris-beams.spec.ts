import { describe, expect, it } from 'vitest';
import { createPiece } from '../../domain/tetris-piece';
import { guideBeam, hardDropBeam } from './tetris-beams';

describe('tetris beams', () => {
  it('guides from under the piece to its landing place', () => {
    const beam = guideBeam(createPiece('corner'), 14, false);
    expect(beam).toEqual({ visible: true, x: 0, centerY: -0.25, height: 3.5, color: '#00f5d4' });
  });

  it('hides the guide when the piece has landed or the game is over', () => {
    const piece = createPiece('corner');
    expect(guideBeam(piece, piece.y, false).visible).toBe(false);
    expect(guideBeam(piece, 14, true).visible).toBe(false);
  });

  it('covers the whole fall of a hard drop', () => {
    expect(hardDropBeam(createPiece('corner'), 14)).toEqual({
      x: 0,
      centerY: 0,
      height: 3.75,
      bottomY: -1.875,
      color: '#00f5d4',
    });
  });
});
