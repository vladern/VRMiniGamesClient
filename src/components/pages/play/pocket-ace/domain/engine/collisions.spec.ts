import { describe, expect, it } from 'vitest';
import { distanceToSegment, sweptDistance } from './collisions';

describe('distanceToSegment', () => {
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 1, y: 0, z: 0 };

  it('measures to the closest point inside the segment', () => {
    expect(distanceToSegment({ x: 0.5, y: 0.3, z: 0 }, a, b)).toBeCloseTo(0.3);
  });

  it('measures to the nearest end beyond the segment', () => {
    expect(distanceToSegment({ x: 2, y: 0, z: 0 }, a, b)).toBeCloseTo(1);
  });

  it('works for a segment of zero length', () => {
    expect(distanceToSegment({ x: 0, y: 2, z: 0 }, a, a)).toBeCloseTo(2);
  });
});

describe('sweptDistance', () => {
  it('catches a fast shot that jumped over its target in one step', () => {
    const target = { x: 0, y: 0, z: -1 };
    const shot = { x: 0, y: 0, z: -1.3 };
    const vel = { x: 0, y: 0, z: -8 };
    expect(sweptDistance(target, shot, vel, 1 / 20)).toBeCloseTo(0);
  });
});
