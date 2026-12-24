import { beforeEach, describe, expect, it } from 'vitest';
import { BoardPointer } from './board-pointer';

describe('BoardPointer', () => {
  let pointer: BoardPointer;
  beforeEach(() => {
    pointer = new BoardPointer();
    pointer.press(1, 100, 100, 0);
  });

  it('is a tap when it is short and stays in place', () => {
    pointer.move(1, 104, 103);
    expect(pointer.release(1, 120)).toBe(true);
    expect(pointer.held).toBeNull();
  });

  it('is not a tap after a drag or a long press', () => {
    pointer.move(1, 160, 100);
    pointer.move(1, 100, 100);
    expect(pointer.release(1, 120)).toBe(false);
    pointer.press(1, 100, 100, 1000);
    expect(pointer.release(1, 1900)).toBe(false);
  });

  it('follows the first finger only', () => {
    pointer.press(2, 300, 300, 10);
    pointer.move(2, 320, 300);
    expect(pointer.held).toEqual({ x: 100, y: 100 });
    expect(pointer.release(2, 20)).toBe(false);
    expect(pointer.held).toEqual({ x: 100, y: 100 });
  });
});
