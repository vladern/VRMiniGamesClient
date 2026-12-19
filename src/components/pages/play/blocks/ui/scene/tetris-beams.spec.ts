import { describe, expect, it } from 'vitest';
import { createPiece } from '../../domain/tetris-piece';
import { guideBeam, hardDropBeam } from './tetris-beams';

describe('tetris beams', () => {
  it('guides from under the piece to its landing place', () => {
    const beam = guideBeam(createPiece('O'), 18, false);
    expect(beam).toEqual({ visible: true, x: 0, centerY: 0, height: 3.52, color: '#ffb703' });
  });

  it('hides the guide when the piece has landed or the game is over', () => {
    const piece = createPiece('O');
    expect(guideBeam(piece, piece.y, false).visible).toBe(false);
    expect(guideBeam(piece, 18, true).visible).toBe(false);
  });

  it('covers the whole fall of a hard drop', () => {
    expect(hardDropBeam(createPiece('O'), 18)).toEqual({
      x: 0,
      centerY: 0,
      height: 4.18,
      bottomY: -2.09,
      color: '#ffb703',
    });
  });
});
