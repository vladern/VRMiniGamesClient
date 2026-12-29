import { describe, expect, it } from 'vitest';
import { keepUp } from './keep-up';

describe('keepUp', () => {
  it('leaves small differences alone', () => {
    expect(keepUp(10, 10.03, true)).toEqual({ jumpTo: null, rate: 1 });
    expect(keepUp(10, 9.97, false)).toEqual({ jumpTo: null, rate: 1 });
  });

  it('catches up without anybody hearing it, and ends up together', () => {
    let mine = 0;
    let theirs = 0.6;
    for (let i = 0; i < 60 * 60; i++) {
      mine += keepUp(mine, theirs, true).rate / 60;
      theirs += 1 / 60;
    }
    expect(Math.abs(mine - theirs)).toBeLessThan(0.041);
    expect(keepUp(0, 0.7, true).rate).toBeLessThanOrEqual(1.04);
    expect(keepUp(0.7, 0, true).rate).toBeGreaterThanOrEqual(0.96);
  });

  it('jumps when the host did, and stops at the same picture', () => {
    expect(keepUp(10, 50, true).jumpTo).toBe(50);
    expect(keepUp(10, 10.3, false).jumpTo).toBe(10.3);
  });
});
