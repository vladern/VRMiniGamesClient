import { describe, expect, it } from 'vitest';
import { fan, ring } from './bullet-patterns';
import { dot, length, normalize, sub } from './vec';

const origin = { x: 0, y: 1.5, z: -2 };
const target = { x: 0.2, y: 1.2, z: -0.4 };
const toTarget = normalize(sub(target, origin));

describe('ring', () => {
  it('fires the asked number of bullets at the asked speed', () => {
    const bullets = ring(origin, target, 8, 0.9, 0, 0.03);
    expect(bullets).toHaveLength(8);
    for (const b of bullets) expect(length(b.vel)).toBeCloseTo(0.9, 5);
  });

  it('moves every bullet towards the target while it widens', () => {
    for (const b of ring(origin, target, 12, 1, 0.4, 0.03)) {
      const along = dot(normalize(b.vel), toTarget);
      expect(along).toBeGreaterThan(0.7);
      expect(along).toBeLessThan(0.99);
    }
  });

  it('turns with the spin, so two rings leave different gaps', () => {
    const a = ring(origin, target, 8, 1, 0, 0.03);
    const b = ring(origin, target, 8, 1, 0.3, 0.03);
    expect(a[0].vel).not.toEqual(b[0].vel);
  });
});

describe('fan', () => {
  it('aims its middle bullet straight at the target', () => {
    const bullets = fan(origin, target, 5, 0.8, 1.2, 0.03);
    expect(dot(normalize(bullets[2].vel), toTarget)).toBeCloseTo(1, 5);
  });

  it('spreads the outer bullets to half the spread on each side', () => {
    const bullets = fan(origin, target, 5, 0.8, 1.2, 0.03);
    expect(Math.acos(dot(normalize(bullets[0].vel), toTarget))).toBeCloseTo(0.4, 4);
    expect(Math.acos(dot(normalize(bullets[4].vel), toTarget))).toBeCloseTo(0.4, 4);
  });
});
