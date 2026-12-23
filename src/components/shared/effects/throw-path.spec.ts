import { describe, expect, it } from 'vitest';
import { burstDirection, throwPath } from './throw-path';

describe('throw path', () => {
  const thrown = { from: [1, 2, 3], speed: [4, 0, 0] } as Parameters<typeof throwPath>[0];

  it('leaves from its origin, slows down and falls', () => {
    expect(throwPath(thrown, 0, 9.8)).toEqual([1, 2, 3]);
    const [x1, y1] = throwPath(thrown, 0.5, 9.8);
    const [x2] = throwPath(thrown, 1, 9.8);
    expect(x2 - x1).toBeLessThan(x1 - 1);
    expect(y1).toBeLessThan(2);
  });

  it('spreads the directions of a burst evenly', () => {
    const all = Array.from({ length: 12 }, (_, i) => burstDirection(i, 12, 0.4));
    for (const [x, y, z] of all) expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
    for (const axis of [0, 1, 2]) expect(Math.abs(all.reduce((sum, d) => sum + d[axis], 0))).toBeLessThan(1.5);
  });
});
