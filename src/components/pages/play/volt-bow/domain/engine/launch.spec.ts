import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../volt-bow.types';
import { fan, launch } from './launch';
import { dot } from './vec';

const AHEAD: Vec3 = { x: 0, y: 0, z: -1 };

describe('a volley', () => {
  it('opens side by side with the bow upright, and one over the other with the bow lying flat', () => {
    const [, right, left] = fan(AHEAD, { x: 0, y: 1, z: 0 });
    expect(Math.abs(right.x)).toBeGreaterThan(0.05);
    expect(right.y).toBeCloseTo(0);
    expect(left.x).toBeCloseTo(-right.x);
    const [, over, under] = fan(AHEAD, { x: 1, y: 0, z: 0 });
    expect(Math.abs(over.y)).toBeGreaterThan(0.05);
    expect(over.x).toBeCloseTo(0);
    expect(under.y).toBeCloseTo(-over.y);
  });

  it('opens the same also when the bow points up or down', () => {
    const dir = { x: 0.3, y: -0.6, z: -0.74 };
    const [middle, ...sides] = fan(dir, { x: 0.5, y: 0.8, z: 0.1 });
    for (const side of sides) expect(dot(side, middle)).toBeCloseTo(Math.cos(0.055), 5);
  });

  it('is one arrow without a bonus', () => {
    let id = 0;
    const shot = { pos: { x: 0, y: 1.5, z: 0 }, dir: AHEAD, up: { x: 1, y: 0, z: 0 }, pull: 1, isCharged: false };
    expect(launch(shot, false, 1, () => ++id)).toHaveLength(1);
    expect(launch(shot, true, 2, () => ++id).map(({ shot: of }) => of)).toEqual([2, 2, 2]);
  });
});
