import { describe, expect, it } from 'vitest';
import { PaddlePointers } from './paddle-pointers';

const finger = (pointerId: number) => ({ pointerId, pointerType: 'touch' });

describe('PaddlePointers', () => {
  it('gives each player the fingers that start on their side', () => {
    const pointers = new PaddlePointers();
    pointers.press(finger(1), false);
    pointers.press(finger(2), true);
    expect([pointers.playerOf(finger(1)), pointers.playerOf(finger(2))]).toEqual(['P1', 'P2']);
    expect(pointers.release(finger(2))).toBe('P2');
    expect(pointers.playerOf(finger(2))).toBe('P1');
  });

  it('keeps the mouse for player 1', () => {
    const pointers = new PaddlePointers();
    pointers.press({ pointerId: 1, pointerType: 'mouse' }, true);
    expect(pointers.playerOf(finger(1))).toBe('P1');
  });
});
