import { describe, expect, it } from 'vitest';
import { FallClock } from './fall-clock';
import { bpmOf, levelOf } from './fall-pattern';

/** Falls in just over ten seconds, at 72 frames per second. */
const fallsAt = (level: number): number => {
  const clock = new FallClock();
  let falls = 0;
  for (let i = 0; i < 725; i++) falls += clock.advance(1 / 72, level);
  return falls;
};

describe('FallClock', () => {
  it('falls once per beat at first and faster with each level', () => {
    expect(fallsAt(1)).toBe(16);
    const falls = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(fallsAt);
    expect([...falls].sort((a, b) => a - b)).toEqual(falls);
    expect(falls[3]).toBeGreaterThan(falls[2] * 1.4);
    expect(fallsAt(40)).toBeLessThan(55);
  });

  it('loses no fall when a frame is slow', () => {
    const clock = new FallClock();
    expect(clock.advance(2.5, 1)).toBe(4);
    expect(clock.beat).toBeCloseTo(4);
    expect(clock.sinceFall).toBeCloseTo(0);
  });

  it('knows when a release is on the beat, a bit before or after', () => {
    const at = (seconds: number, level: number) => {
      const clock = new FallClock();
      clock.advance(seconds, level);
      return clock.isOnBeat(level);
    };
    expect([0.55, 0.625, 0.7].map((s) => at(s, 1))).toEqual([true, true, true]);
    expect([0.3, 0.45, 0.9].map((s) => at(s, 1))).toEqual([false, false, false]);
    // Fast levels ask for more precision, or any release would count.
    const share = Array.from({ length: 200 }, (_, i) => at(1 + i / 200, 9)).filter(Boolean).length / 200;
    expect(share).toBeLessThan(0.5);
  });

  it('goes up a level every six rows, up to a top tempo', () => {
    expect([0, 5, 6, 13].map(levelOf)).toEqual([1, 1, 2, 3]);
    expect(bpmOf(50)).toBe(152);
  });
});
