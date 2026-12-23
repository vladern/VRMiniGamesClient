import { describe, expect, it } from 'vitest';
import { FULL_DRAW_M, STRING_REST_M, canGrabString, drawBow } from './bow-draw';

const GRIP = { x: 0, y: 1.4, z: -0.5 };

describe('drawBow', () => {
  it('points from the hand on the string to the bow', () => {
    const { dir } = drawBow(GRIP, { x: 0, y: 1.4, z: 0 });
    expect(dir.z).toBeCloseTo(-1);
    expect(drawBow(GRIP, { x: 0, y: 1.2, z: 0 }).dir.y).toBeGreaterThan(0);
  });

  it('is at rest with the hand on the string and full at the end of the draw', () => {
    expect(drawBow(GRIP, { ...GRIP, z: GRIP.z + STRING_REST_M }).pull).toBeCloseTo(0);
    expect(drawBow(GRIP, { ...GRIP, z: GRIP.z + STRING_REST_M + FULL_DRAW_M }).pull).toBeCloseTo(1);
  });

  it('keeps the string at the full draw when the arm goes further', () => {
    const { pull, nock } = drawBow(GRIP, { ...GRIP, z: GRIP.z + 2 });
    expect(pull).toBe(1);
    expect(nock.z - GRIP.z).toBeCloseTo(STRING_REST_M + FULL_DRAW_M);
  });

  it('survives both hands in the same place', () => {
    expect(drawBow(GRIP, GRIP)).toMatchObject({ pull: 0, dir: { z: -1 } });
  });
});

describe('canGrabString', () => {
  const forward = { x: 0, y: 0, z: -1 };

  it('needs the hand near the string', () => {
    expect(canGrabString(GRIP, forward, { ...GRIP, z: GRIP.z + 0.2 })).toBe(true);
    expect(canGrabString(GRIP, forward, { ...GRIP, z: GRIP.z + 0.6 })).toBe(false);
  });
});
