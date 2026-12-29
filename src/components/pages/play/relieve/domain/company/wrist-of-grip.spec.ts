import { describe, expect, it } from 'vitest';
import { turned } from '../snacks/points';
import type { Pose } from './company.types';
import { closedBy, wristOfGrip } from './wrist-of-grip';

/** Between the controller and the hand that holds it. */
const SLANT = (35 * Math.PI) / 180;
const grip: Pose = { at: { x: 1, y: 1, z: 0 }, turn: [0, 0, 0, 1] };
const expectPoint = (point: Pose['at'], x: number, y: number, z: number): void => {
  expect(point.x).toBeCloseTo(x, 5);
  expect(point.y).toBeCloseTo(y, 5);
  expect(point.z).toBeCloseTo(z, 5);
};

describe('wristOfGrip', () => {
  it('has the palms facing each other, and the fingers at a slant from the controller', () => {
    for (const [side, out] of [['left', -1], ['right', 1]] as const) {
      const { at, turn } = wristOfGrip(grip, side);
      expectPoint(turned({ x: 0, y: 1, z: 0 }, turn), out, 0, 0);
      expectPoint(turned({ x: 0, y: 0, z: -1 }, turn), 0, -Math.cos(SLANT), -Math.sin(SLANT));
      expectPoint(turned({ x: -out, y: 0, z: 0 }, turn), 0, Math.sin(SLANT), -Math.cos(SLANT));
      expect(at.y).toBeGreaterThan(1);
      expect((at.x - 1) * out).toBeGreaterThan(0);
    }
  });

  it('turns with the controller', () => {
    // As it is held to point ahead: the fingers look ahead too, a little down, and the thumb is on top.
    const up = Math.PI / 4;
    for (const side of ['left', 'right'] as const) {
      const { turn } = wristOfGrip({ ...grip, turn: [Math.sin(up / 2), 0, 0, Math.cos(up / 2)] }, side);
      expect(turned({ x: 0, y: 0, z: -1 }, turn).z).toBeLessThan(-0.95);
      expect(turned({ x: side === 'left' ? 1 : -1, y: 0, z: 0 }, turn).y).toBeGreaterThan(0.95);
    }
  });

  it('puts both hands around the controller alike', () => {
    const [left, right] = (['left', 'right'] as const).map((side) => wristOfGrip(grip, side).at);
    expectPoint(left, 2 - right.x, right.y, right.z);
  });
});

describe('closedBy', () => {
  it('goes from an open hand to a fist', () => {
    expect(closedBy(0.18)).toBe(0);
    expect(closedBy(0.12)).toBeCloseTo(0.5);
    expect(closedBy(0.06)).toBe(1);
  });
});
