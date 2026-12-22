import { beforeEach, describe, expect, it } from 'vitest';
import { BeamGrab } from './beam-grab';
import type { BeamHand } from './beam-grab.types';

const PIECE = {};
const right = (x: number, y: number, isPressed = true, isOnButton = false): BeamHand => ({
  hand: 'right',
  isPressed,
  isOnButton,
  aim: { x, y },
});

describe('BeamGrab', () => {
  let grab: BeamGrab;
  beforeEach(() => {
    grab = new BeamGrab();
  });

  it('takes the piece from anywhere and carries it with the hand', () => {
    expect(grab.poll(0, [right(9, 8)], PIECE, 4)).toEqual({ event: 'grab', column: 4 });
    expect(grab.poll(20, [right(9.5, 8)], PIECE, 4).column).toBe(4);
    expect(grab.poll(40, [right(12, 8)], PIECE, 4).column).toBe(7);
  });

  it('does not shake between two columns', () => {
    grab.poll(0, [right(5, 8)], PIECE, 4);
    let column = 4;
    const seen = [0.5, 0.6, 0.45, 0.7, 0.5, 0.6, 0.4].map((dx, i) => {
      column = grab.poll(20 * (i + 1), [right(5 + dx, 8)], PIECE, column).column ?? -1;
      return column;
    });
    expect(seen).toEqual([4, 4, 4, 5, 5, 5, 5]);
  });

  it('slams with a flick, in the column from before it', () => {
    grab.poll(0, [right(5, 6)], PIECE, 4);
    expect(grab.poll(40, [right(5.9, 8)], PIECE, 4)).toEqual({ event: 'none', column: 4 });
    expect(grab.poll(80, [right(7, 11)], PIECE, 4)).toEqual({ event: 'slam', column: 4 });
    expect(grab.holding).toBeNull();
    // The trigger is still down: the next piece needs a new press.
    expect(grab.poll(100, [right(7, 11)], {}, 4)).toEqual({ event: 'none', column: null });
  });

  it('does not slam when the hand goes down slowly', () => {
    grab.poll(0, [right(5, 2)], PIECE, 4);
    const events = Array.from(
      { length: 40 },
      (_, i) => grab.poll(20 * (i + 1), [right(5, 2 + i * 0.3)], PIECE, 4).event
    );
    expect(events).not.toContain('slam');
  });

  it('lets go with the trigger, without dropping, and when the piece is gone', () => {
    grab.poll(0, [right(5, 6)], PIECE, 4);
    expect(grab.poll(20, [right(5, 6, false)], PIECE, 4)).toEqual({ event: 'none', column: null });
    grab.poll(40, [right(5, 6)], PIECE, 4);
    expect(grab.holding).toBe('right');
    grab.poll(60, [right(5, 6)], null, 4);
    expect(grab.holding).toBeNull();
  });

  it('leaves the trigger to a button', () => {
    expect(grab.poll(0, [right(5, 6, true, true)], PIECE, 4).event).toBe('none');
    expect(grab.holding).toBeNull();
  });

  it('keeps the piece where a turn left it', () => {
    grab.poll(0, [right(5, 6)], PIECE, 4);
    grab.regrip(6);
    expect(grab.poll(20, [right(5, 6)], PIECE, 6).column).toBe(6);
  });
});
