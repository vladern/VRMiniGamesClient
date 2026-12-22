import { describe, expect, it } from 'vitest';
import { BeatClock } from './beat-clock';

describe('BeatClock', () => {
  it('ignores the shake of the frames', () => {
    const clock = new BeatClock();
    expect(clock.sync(0, 120, 10)).toBe(true);
    expect(clock.sync(1, 120, 10.51)).toBe(false);
    expect(clock.timeOf(4)).toBe(12);
  });

  it('changes tempo without a jump and follows a real one', () => {
    const clock = new BeatClock();
    clock.sync(0, 120, 10);
    expect(clock.sync(2, 60, 11.02)).toBe(false);
    expect(clock.timeOf(3)).toBe(12);
    expect(clock.sync(3, 60, 15)).toBe(true);
    expect(clock.timeOf(4)).toBe(16);
  });
});
