import { describe, expect, it } from 'vitest';
import { BowHaptics } from './bow-haptics';

describe('BowHaptics', () => {
  it('ticks harder the longer the draw, and is quiet while the string is still', () => {
    const haptics = new BowHaptics();
    haptics.next(true, 0, true);
    const [soft] = haptics.next(true, 0.2, true);
    expect(haptics.next(true, 0.2, true)).toEqual([]);
    const [hard] = haptics.next(true, 0.9, false);
    expect(hard.intensity).toBeGreaterThan(soft.intensity);
  });

  it('says when the hand gets to the string and when it takes it', () => {
    const haptics = new BowHaptics();
    expect(haptics.next(false, 0, false)).toEqual([]);
    expect(haptics.next(false, 0, true)).toHaveLength(1);
    expect(haptics.next(false, 0, true)).toEqual([]);
    expect(haptics.next(true, 0, true)[0].intensity).toBeGreaterThan(0.5);
  });
});
