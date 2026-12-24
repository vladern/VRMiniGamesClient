import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldRepeat } from './hold-repeat';

describe('HoldRepeat', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits, then repeats until it stops', () => {
    const action = vi.fn();
    const repeat = new HoldRepeat();
    repeat.start(action);
    vi.advanceTimersByTime(180);
    expect(action).not.toHaveBeenCalled();
    vi.advanceTimersByTime(135);
    expect(action).toHaveBeenCalledTimes(3);
    repeat.stop();
    vi.advanceTimersByTime(500);
    expect(action).toHaveBeenCalledTimes(3);
  });

  it('can be stopped by its own action', () => {
    const repeat = new HoldRepeat();
    const action = vi.fn(() => repeat.stop());
    repeat.start(action);
    vi.advanceTimersByTime(1000);
    expect(action).toHaveBeenCalledTimes(1);
  });
});
