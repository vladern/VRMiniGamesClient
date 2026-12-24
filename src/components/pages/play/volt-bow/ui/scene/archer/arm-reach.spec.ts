import { describe, expect, it } from 'vitest';
import { distance } from '../../../domain/engine/vec';
import { ARM_M, elbowAt, withinReach } from './arm-reach';

const SHOULDER = { x: 0.2, y: 1.4, z: 0 };
const DOWN = { x: 0.3, y: -1, z: 0 };

describe('the arm of the other archer', () => {
  it('keeps the length of its bones and bends down', () => {
    const hand = { x: 0.1, y: 1.45, z: -0.35 };
    const elbow = elbowAt(SHOULDER, hand, DOWN);
    expect(distance(SHOULDER, elbow)).toBeCloseTo(0.29, 5);
    expect(distance(elbow, hand)).toBeCloseTo(0.27, 5);
    expect(elbow.y).toBeLessThan(1.4);
  });

  it('is straight for something far away', () => {
    const hand = withinReach(SHOULDER, { x: 0.2, y: 1.4, z: -3 });
    expect(hand.z).toBeCloseTo(-ARM_M, 5);
    expect(elbowAt(SHOULDER, hand, DOWN).y).toBeCloseTo(1.4, 0);
    expect(withinReach(SHOULDER, { x: 0.2, y: 1.2, z: 0 })).toEqual({ x: 0.2, y: 1.2, z: 0 });
  });
});
