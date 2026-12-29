import { describe, expect, it } from 'vitest';
import { turned } from '../snacks/points';
import type { Pose } from './company.types';
import { closedBy, wristOfGrip } from './wrist-of-grip';

const grip: Pose = { at: { x: 1, y: 1, z: 0 }, turn: [0, 0, 0, 1] };
const expectPoint = (point: Pose['at'], x: number, y: number, z: number): void => {
  expect(point.x).toBeCloseTo(x, 5);
  expect(point.y).toBeCloseTo(y, 5);
  expect(point.z).toBeCloseTo(z, 5);
};

describe('wristOfGrip', () => {
  it('has the palms facing each other, the thumbs forward and the fingers down', () => {
    for (const [side, out] of [['left', -1], ['right', 1]] as const) {
      const { at, turn } = wristOfGrip(grip, side);
      expectPoint(turned({ x: 0, y: 1, z: 0 }, turn), out, 0, 0);
      expectPoint(turned({ x: 0, y: 0, z: -1 }, turn), 0, -1, 0);
      expectPoint(turned({ x: -out, y: 0, z: 0 }, turn), 0, 0, -1);
      expect(at.y).toBeGreaterThan(1);
      expect((at.x - 1) * out).toBeGreaterThan(0);
    }
  });

  it('turns with the controller', () => {
    const half = Math.SQRT1_2;
    const { turn } = wristOfGrip({ ...grip, turn: [half, 0, 0, half] }, 'left');
    // A quarter turn up: the thumb looks up and the fingers forward.
    expectPoint(turned({ x: 1, y: 0, z: 0 }, turn), 0, 1, 0);
    expectPoint(turned({ x: 0, y: 0, z: -1 }, turn), 0, 0, -1);
  });
});

describe('closedBy', () => {
  it('goes from an open hand to a fist', () => {
    expect(closedBy(0.18)).toBe(0);
    expect(closedBy(0.12)).toBeCloseTo(0.5);
    expect(closedBy(0.06)).toBe(1);
  });
});
