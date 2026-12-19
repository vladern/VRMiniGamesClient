import { describe, expect, it } from 'vitest';
import type { TablePongInput } from '../../domain/table-pong.types';
import { isCapturedKey, pressKey, releaseAllKeys, releaseKey } from './volley-keymap';

describe('volley keymap', () => {
  it('moves player 1 with WASD and the arrows when playing alone', () => {
    const input: TablePongInput = {};
    pressKey(input, 'W', false);
    pressKey(input, 'ArrowLeft', false);
    expect(input).toEqual({ p1Up: true, p1Left: true });
  });

  it('gives the arrows to player 2 on a shared keyboard', () => {
    const input: TablePongInput = {};
    pressKey(input, 'ArrowUp', true);
    expect(input).toEqual({ p2Up: true });
    releaseKey(input, 'ArrowUp');
    expect(input).toEqual({ p1Up: false, p2Up: false });
  });

  it('releases everything and captures only the keys that scroll', () => {
    const input: TablePongInput = { p1Up: true, p2Right: true };
    releaseAllKeys(input);
    expect(Object.values(input).some(Boolean)).toBe(false);
    expect([isCapturedKey(' '), isCapturedKey('ArrowUp'), isCapturedKey('w')]).toEqual([true, true, false]);
  });
});
