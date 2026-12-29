import { describe, expect, it } from 'vitest';
import { QualityGovernor } from './quality-governor';
import { QUALITY_LEVELS, startingLevel } from './quality-levels';

const smooth = { missedRefreshRatio: 0.01, aheadSeconds: 30 };
const jerky = { missedRefreshRatio: 0.3, aheadSeconds: 30 };

describe('quality', () => {
  it('starts lower in a headset or a phone', () => {
    expect(startingLevel('auto', true)).toBeGreaterThan(startingLevel('auto', false));
    expect(QUALITY_LEVELS[startingLevel('auto', true)].depthSide).toBe(336);
    expect(startingLevel('best', true)).toBeLessThan(startingLevel('auto', true));
    expect(startingLevel('best', false)).toBe(0);
  });

  it('gives up depth, then its rate, and the film last', () => {
    for (let i = 1; i < QUALITY_LEVELS.length; i++) {
      const [before, after] = [QUALITY_LEVELS[i - 1], QUALITY_LEVELS[i]];
      expect(after.depthSide).toBeLessThanOrEqual(before.depthSide);
      expect(after.mapsPerSecond).toBeLessThanOrEqual(before.mapsPerSecond);
      if (after.pictureSide < before.pictureSide) expect(after.mapsPerSecond).toBe(2);
    }
  });

  it('goes down only when it goes wrong twice in a row', () => {
    const governor = new QualityGovernor(1);
    expect(governor.judge(jerky)).toBe(false);
    expect(governor.judge(smooth)).toBe(false);
    expect(governor.judge(jerky)).toBe(false);
    expect(governor.judge({ missedRefreshRatio: 0, aheadSeconds: 0.5 })).toBe(true);
    expect(governor.level).toBe(2);
  });

  it('can go down several levels at once, never past the last', () => {
    const governor = new QualityGovernor(3, 2);
    const after = [1, 2, 3, 4].map(() => (governor.judge(jerky), governor.level));
    expect(after).toEqual([3, 5, 5, QUALITY_LEVELS.length - 1]);
  });

  it('stops at the lightest', () => {
    const governor = new QualityGovernor(QUALITY_LEVELS.length - 1);
    expect([1, 2, 3].map(() => governor.judge(jerky))).toEqual([false, false, false]);
  });
});
