import { describe, expect, it } from 'vitest';
import type { PocketAceEnemy } from '../../domain/pocket-ace.types';
import { meetDistance, twinPosition } from './shot-aim';

const enemyAt = (x: number, z: number): PocketAceEnemy => ({ pos: { x, y: 0, z }, radius: 0.1 }) as PocketAceEnemy;
const shot = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: -8 } };

describe('shot aim', () => {
  it('joins a bit before the first enemy ahead, however far it is', () => {
    expect(meetDistance(shot, [enemyAt(0, -3), enemyAt(0, -1)])).toBeCloseTo(0.585);
    expect(meetDistance(shot, [enemyAt(0, -3)])).toBeCloseTo(1.885);
  });

  it('ignores enemies behind or to the side', () => {
    expect(meetDistance(shot, [enemyAt(0, 1), enemyAt(0.5, -1)])).toBe(meetDistance(shot, []));
  });

  it('goes from each gun to the meeting point, and then both lines are one', () => {
    const meet = { x: 0, y: 0, z: -1 };
    const late = { x: 0, y: 0, z: -2 };
    expect(twinPosition({ x: 0.1, y: 0, z: 0 }, meet, late, 0.5)).toEqual({ x: 0.05, y: 0, z: -0.5 });
    expect(twinPosition({ x: 0.1, y: 0, z: 0 }, meet, late, 1)).toBe(late);
    expect(twinPosition({ x: -0.1, y: 0, z: 0 }, meet, late, 1)).toBe(late);
  });
});
