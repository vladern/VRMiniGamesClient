import { describe, expect, it } from 'vitest';
import { BOARD_ROWS } from '../../../domain/tetris.constants';
import { fallLeft, rowDrops } from './row-fall';

describe('row fall', () => {
  it('drops only what was above each burst row', () => {
    const drops = rowDrops([BOARD_ROWS - 1, BOARD_ROWS - 3]);
    expect(drops).toHaveLength(BOARD_ROWS);
    expect(drops.slice(0, 2)).toEqual([0, 0]);
    expect(drops[2]).toBe(2);
    expect(drops[BOARD_ROWS - 2]).toBe(2);
    // This row was between the two that burst.
    expect(drops[BOARD_ROWS - 1]).toBe(1);
  });

  it('starts at the old height, speeds up and rests on the new one', () => {
    expect(fallLeft(2, 0)).toBe(2);
    const early = fallLeft(2, 0) - fallLeft(2, 0.05);
    const late = fallLeft(2, 0.05) - fallLeft(2, 0.1);
    expect(late).toBeGreaterThan(early);
    expect(fallLeft(2, 1)).toBe(0);
    expect(fallLeft(0, 0)).toBe(0);
  });
});
