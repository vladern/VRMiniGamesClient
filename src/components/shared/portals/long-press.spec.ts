import { describe, expect, it } from 'vitest';
import { LongPress } from './long-press';

describe('LongPress', () => {
  it('answers once when the button has been held long enough', () => {
    const press = new LongPress(800);
    expect(press.step(0, true)).toBe(false);
    expect(press.step(799, true)).toBe(false);
    expect(press.step(800, true)).toBe(true);
    expect(press.step(900, true)).toBe(false);
  });

  it('starts again after a release', () => {
    const press = new LongPress(800);
    press.step(0, true);
    press.step(500, false);
    expect(press.isDown).toBe(false);
    expect(press.step(900, true)).toBe(false);
    expect(press.step(1700, true)).toBe(true);
  });
});
