import { describe, expect, it } from 'vitest';
import { DpadStateTracker } from './dpad-tracker';

describe('DpadStateTracker', () => {
  it('tells each change once', () => {
    const tracker = new DpadStateTracker();
    expect(tracker.hold(['left'])).toEqual([{ direction: 'left', active: true }]);
    expect(tracker.hold(['left'])).toEqual([]);
    expect(tracker.hold([])).toEqual([{ direction: 'left', active: false }]);
  });

  it('follows a thumb that slides from one arm to others', () => {
    const tracker = new DpadStateTracker();
    tracker.hold(['left']);
    expect(tracker.hold(['up', 'right'])).toEqual([
      { direction: 'up', active: true },
      { direction: 'left', active: false },
      { direction: 'right', active: true },
    ]);
    expect(tracker.snapshot()).toEqual({ up: true, down: false, left: false, right: true });
  });
});
