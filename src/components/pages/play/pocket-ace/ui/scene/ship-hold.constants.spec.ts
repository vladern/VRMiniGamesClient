import { describe, expect, it } from 'vitest';
import { dot } from '../../domain/engine/vec';
import { HAND_POINTING, HAND_UP } from './ship-hold.constants';

describe('how the hand holds the ship', () => {
  it('keeps the roof square to the nose, and on the upper side of the hand', () => {
    expect(dot(HAND_POINTING, HAND_UP)).toBeCloseTo(0);
    expect(HAND_UP.y).toBeGreaterThan(0);
  });
});
