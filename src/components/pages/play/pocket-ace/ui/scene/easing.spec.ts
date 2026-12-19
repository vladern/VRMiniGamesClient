import { describe, expect, it } from 'vitest';
import { clamp, follow, popIn, settle } from './easing';

describe('easing', () => {
  it('pops in from nothing, past full size, and settles on it', () => {
    expect(popIn(0)).toBeCloseTo(0);
    expect(popIn(0.6)).toBeGreaterThan(1);
    expect(popIn(1)).toBe(1);
    expect(popIn(9)).toBe(1);
  });

  it('settles from one to zero', () => {
    expect(settle(0)).toBe(1);
    expect(settle(Infinity)).toBe(0);
  });

  it('follows at the same pace whatever the frame rate', () => {
    const twoSteps = 1 - (1 - follow(5, 0.01)) ** 2;
    expect(twoSteps).toBeCloseTo(follow(5, 0.02));
  });

  it('clamps', () => {
    expect([clamp(-1, 0, 2), clamp(1, 0, 2), clamp(3, 0, 2)]).toEqual([0, 1, 2]);
  });
});
