import { describe, expect, it } from 'vitest';
import { BOARD_COLS } from '../../../domain/tetris.constants';
import { burstFlash } from './burst-flash';

describe('burst flash', () => {
  it('runs from the middle of the row to both sides', () => {
    const middle = BOARD_COLS / 2;
    expect(burstFlash(middle, 0.1)).toBeGreaterThan(burstFlash(BOARD_COLS - 1, 0.1));
    expect(burstFlash(0, 0.2)).toBeCloseTo(burstFlash(BOARD_COLS - 1, 0.2), 6);
  });

  it('stays bright once the wave has passed', () => {
    for (let ageS = 0.35; ageS < 1; ageS += 0.05) expect(burstFlash(0, ageS)).toBeGreaterThan(0.7);
  });
});
