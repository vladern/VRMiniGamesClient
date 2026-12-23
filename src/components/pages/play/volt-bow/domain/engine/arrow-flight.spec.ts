import { describe, expect, it } from 'vitest';
import type { Arrow, Vec3 } from '../volt-bow.types';
import { flightPoint, flyArrow, launchSpeed } from './arrow-flight';
import { distance, dot, unit } from './vec';

const START = { x: 0, y: 0, z: 0 };
const arrowTo = (dir: Vec3, speed: number): Arrow => ({
  id: 1, pos: START, vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed }, dir, turn: { x: 0, y: 0, z: 0 }, isCharged: false, from: START, ageS: 0, shot: 1,
});
function fly(arrow: Arrow, seconds: number): void {
  for (let i = 0; i < seconds * 120; i++) arrow.pos = flyArrow(arrow, 1 / 120);
}

describe('launchSpeed', () => {
  it('goes from 3 to 30 m/s, as in Longbow', () => {
    expect(launchSpeed(0.1)).toBeCloseTo(3);
    expect(launchSpeed(0.55)).toBeCloseTo(16.5);
    expect(launchSpeed(1)).toBeCloseTo(30);
  });
});

describe('flyArrow', () => {
  it('goes where flightPoint says', () => {
    const dir = unit({ x: 0.1, y: 0.2, z: -1 });
    const arrow = arrowTo(dir, 30);
    fly(arrow, 1);
    expect(distance(arrow.pos, flightPoint(START, dir, 30, 1))).toBeLessThan(0.1);
  });

  it('lowers the tip as it falls, a little later than its path', () => {
    const arrow = arrowTo({ x: 0, y: 0, z: -1 }, 20);
    fly(arrow, 0.1);
    const path = unit(arrow.vel);
    expect(arrow.dir.y).toBeLessThan(0);
    expect(arrow.dir.y).toBeGreaterThan(path.y);
    fly(arrow, 1.2);
    expect(dot(arrow.dir, unit(arrow.vel))).toBeGreaterThan(0.97);
  });

  it('straightens an arrow that leaves crooked', () => {
    const arrow = { ...arrowTo({ x: 0, y: 0, z: -1 }, 30), dir: unit({ x: 0.3, y: 0, z: -1 }) };
    const before = dot(arrow.dir, unit(arrow.vel));
    fly(arrow, 0.2);
    expect(dot(arrow.dir, unit(arrow.vel))).toBeGreaterThan(before);
  });
});
