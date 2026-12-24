import { describe, expect, it } from 'vitest';
import { boardAim } from './board-aim';
import { VR_CELL, WELL_HEIGHT, WELL_WIDTH, WELL_Y, WELL_Z } from './tetris-scene.constants';

const AHEAD = { x: 0, y: 0, z: -1 };

describe('boardAim', () => {
  it('counts cells from the top left corner of the board', () => {
    const corner = { x: -WELL_WIDTH / 2 + VR_CELL, y: WELL_Y + WELL_HEIGHT / 2 - 3 * VR_CELL, z: 0 };
    const aim = boardAim(corner, AHEAD);
    expect(aim?.x).toBeCloseTo(1);
    expect(aim?.y).toBeCloseTo(3);
  });

  it('is nothing when the line goes away from the board', () => {
    expect(boardAim({ x: 0, y: 0, z: WELL_Z + 2 }, { x: 0, y: 0, z: 1 })).toBeNull();
  });
});
