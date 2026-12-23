import { describe, expect, it } from 'vitest';
import { hitSlope, hitSolid } from './hit-tests';

const BOX = { min: { x: -1, y: -1, z: -1 }, max: { x: 1, y: 1, z: 1 } };

describe('hitSolid', () => {
  it('says where and on which side it is hit', () => {
    expect(hitSolid({ x: 0, y: 0, z: 3 }, { x: 0, y: 0, z: -1 }, BOX)).toEqual({ t: 0.5, normal: { x: 0, y: 0, z: 1 } });
    expect(hitSolid({ x: 0.5, y: 2, z: 0 }, { x: 0, y: 0, z: 0 }, BOX)?.normal).toEqual({ x: 0, y: 1, z: 0 });
  });

  it('misses beside it, before it and from the inside', () => {
    expect(hitSolid({ x: 2, y: 0, z: 3 }, { x: 2, y: 0, z: -3 }, BOX)).toBeNull();
    expect(hitSolid({ x: 0, y: 0, z: 3 }, { x: 0, y: 0, z: 2 }, BOX)).toBeNull();
    expect(hitSolid({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -3 }, BOX)).toBeNull();
  });
});

describe('hitSlope', () => {
  const slope = { from: { x: 0, y: 2, z: 0 }, to: { x: 0, y: 0, z: 4 }, width: 2 };

  it('is hit from over it, with a normal that leans down the slope', () => {
    const hit = hitSlope({ x: 0, y: 2, z: 2 }, { x: 0, y: 0, z: 2 }, slope);
    expect(hit?.t).toBeCloseTo(0.5);
    expect(hit?.normal.z).toBeGreaterThan(0.3);
  });

  it('lets arrows pass under it and beside it', () => {
    expect(hitSlope({ x: 0, y: 0.5, z: 2 }, { x: 0, y: 0, z: 2 }, slope)).toBeNull();
    expect(hitSlope({ x: 1.5, y: 2, z: 2 }, { x: 1.5, y: 0, z: 2 }, slope)).toBeNull();
  });
});
