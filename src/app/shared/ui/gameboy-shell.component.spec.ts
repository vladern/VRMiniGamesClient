import { describe, expect, it } from 'vitest';
import { DpadStateTracker } from './dpad-tracker';

describe('DpadStateTracker', () => {
  it('tracks direction holds without duplicate state transitions', () => {
    const tracker = new DpadStateTracker();

    const first = tracker.press('left');
    expect(first.changed).toBe(true);
    expect(first.state.left).toBe(true);

    const repeat = tracker.press('left');
    expect(repeat.changed).toBe(false);

    const released = tracker.release('left');
    expect(released.changed).toBe(true);
    expect(released.state.left).toBe(false);
  });

  it('releases all held directions cleanly on releaseAll', () => {
    const tracker = new DpadStateTracker();
    tracker.press('up');
    tracker.press('right');

    const released = tracker.releaseAll();
    expect(released).toEqual(['up', 'right']);
    expect(tracker.snapshot()).toEqual({ up: false, down: false, left: false, right: false });
    expect(tracker.releaseAll()).toEqual([]);
  });
});
