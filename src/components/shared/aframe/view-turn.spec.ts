import { describe, expect, it } from 'vitest';
import { ViewTurn } from './view-turn';

const REACH = (80 * Math.PI) / 180;
const settle = (turn: ViewTurn, x: number, halfWidth: number): number => {
  for (let i = 0; i < 200; i++) turn.follow(x, halfWidth, 1 / 60);
  return turn.right;
};

describe('ViewTurn', () => {
  it('looks ahead while the pointer is in the middle', () => {
    expect(settle(new ViewTurn(REACH), 0, 0.7)).toBeCloseTo(0);
  });

  it('shows the edge of the arena at the edge of the screen, whatever its shape', () => {
    for (const halfWidth of [0.6, 0.85, 1.5]) {
      const half = Math.atan(halfWidth);
      expect(settle(new ViewTurn(REACH), 1, halfWidth) + half).toBeCloseTo(REACH);
      expect(settle(new ViewTurn(REACH), -1, halfWidth) - half).toBeCloseTo(-REACH);
    }
  });

  it('stays still when everything is already in view', () => {
    expect(settle(new ViewTurn(0.5), 1, 2)).toBe(0);
  });
});
