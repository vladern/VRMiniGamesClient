import { describe, expect, it } from 'vitest';
import { XrButtonTracker } from './xr-button-tracker';

const hand = (handedness: string, ...pressed: boolean[]) => ({
  handedness,
  gamepad: { buttons: pressed.map((p) => ({ pressed: p })) },
});

describe('XrButtonTracker', () => {
  it('reports a press once while the button stays down', () => {
    const tracker = new XrButtonTracker();
    expect(tracker.read(hand('right', true))(0)).toBe(true);
    expect(tracker.read(hand('right', true))(0)).toBe(false);
    tracker.read(hand('right', false));
    expect(tracker.read(hand('right', true))(0)).toBe(true);
  });

  it('keeps the hands apart and forgets everything on clear', () => {
    const tracker = new XrButtonTracker();
    tracker.read(hand('right', true));
    expect(tracker.read(hand('left', true))(0)).toBe(true);
    tracker.clear();
    expect(tracker.read(hand('right', true))(0)).toBe(true);
  });
});
