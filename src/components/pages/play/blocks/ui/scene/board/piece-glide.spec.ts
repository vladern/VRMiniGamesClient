import { describe, expect, it } from 'vitest';
import { createPiece } from '../../../domain/tetris-piece';
import { PieceGlide } from './piece-glide';

describe('PieceGlide', () => {
  it('slides to the new cell instead of jumping', () => {
    const piece = createPiece('bar');
    const glide = new PieceGlide(false);
    glide.follow(piece, 0.016);
    const start = piece.x;
    piece.x += 1;
    glide.follow(piece, 0.016);
    expect(glide.x).toBeGreaterThan(start);
    expect(glide.x).toBeLessThan(piece.x);
    for (let i = 0; i < 60; i++) glide.follow(piece, 0.016);
    expect(glide.x).toBeCloseTo(piece.x, 3);
  });

  it('takes the short way when it turns from the last position to the first', () => {
    const piece = createPiece('bar');
    piece.rotation = 3;
    const glide = new PieceGlide(false);
    glide.follow(piece, 0.016);
    piece.rotation = 0;
    glide.follow(piece, 0);
    expect(glide.turn).toBeCloseTo(Math.PI / 2, 6);
  });

  it('starts a new piece in its place, and never slides under reduced motion', () => {
    const glide = new PieceGlide(false);
    glide.follow(createPiece('bar'), 0.016);
    const next = createPiece('cup');
    next.x = 9;
    glide.follow(next, 0.016);
    expect(glide.x).toBe(9);

    const still = new PieceGlide(true);
    still.follow(next, 0.016);
    next.x = 2;
    still.follow(next, 0.016);
    expect(still.x).toBe(2);
  });
});
