import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../volt-bow.types';
import { alignment, drawBow } from './bow-draw';
import { FULL_DRAW_M, STRING_REST_M } from './bow-draw.constants';

const rest = { x: 0, y: 1.4, z: -0.5 };
const AHEAD = { x: 0, y: 0, z: -1 };
/** The eye right behind the hand, so that it doesn't move the aim. */
const draw = (hand: Vec3, heldS = 1, eye: Vec3 = { x: 0, y: 1.45, z: 3 }) => drawBow({ rest, hand, eye, heldS, startDir: AHEAD });
const pulled = (m: number): Vec3 => ({ ...rest, z: rest.z + STRING_REST_M + m });

describe('drawBow', () => {
  it('points from the hand on the string to the bow', () => {
    expect(draw(pulled(0.3)).dir.z).toBeCloseTo(-1);
    expect(draw({ x: 0, y: 1.2, z: 0 }).dir.y).toBeGreaterThan(0);
  });

  it('is full at the end of the draw and stays there when the arm goes further', () => {
    expect(draw(pulled(0)).pull).toBeCloseTo(0);
    expect(draw(pulled(FULL_DRAW_M / 2)).pull).toBeCloseTo(0.5);
    expect(draw(pulled(2)).pull).toBe(1);
  });

  it('turns from where the bow pointed little by little', () => {
    const low = { x: 0, y: 1.1, z: 0 };
    expect(draw(low, 0).dir.y).toBeCloseTo(0);
    expect(draw(low, 0.07).dir.y).toBeLessThan(draw(low, 0.2).dir.y);
  });

  it('lifts the string to the eye at full draw, so the arrow points a little lower', () => {
    const { dir } = draw(pulled(FULL_DRAW_M), 1, { x: 0, y: 1.6, z: 0.25 });
    expect(dir.y).toBeLessThan(-0.05);
  });

  it('survives both hands in the same place', () => {
    expect(draw(rest)).toMatchObject({ pull: 0, dir: { z: -1 } });
  });
});

describe('alignment', () => {
  it('goes from the hand to the bow on the last centimeters', () => {
    expect(alignment(0.3)).toBe(0);
    expect(alignment(0.115)).toBeCloseTo(0.5);
    expect(alignment(0.05)).toBe(1);
  });
});
