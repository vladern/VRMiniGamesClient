import { describe, expect, it } from 'vitest';
import type { Point } from '../snacks/snacks.types';
import { FingerSprings } from './finger-springs';
import { fingersOfController, fingersOfGrip, fingersOfHand, gripOf } from './fingers';
import type { ControllerTouch } from './fingers.types';

const held: ControllerTouch = { trigger: 0, squeeze: 0, hasIndex: true, hasThumb: true };

describe('fingersOfController', () => {
  it('moves the index finger with the trigger and the last three with the grip, and only them', () => {
    const rest = fingersOfController(held);
    const pulled = fingersOfController({ ...held, trigger: 1 });
    expect(pulled[1]).toBe(1);
    expect([pulled[0], ...pulled.slice(2)]).toEqual([rest[0], ...rest.slice(2)]);
    const squeezed = fingersOfController({ ...held, squeeze: 1 });
    expect(squeezed.slice(2)).toEqual([1, 1, 1]);
    expect(squeezed[1]).toBe(rest[1]);
    const half = fingersOfController({ ...held, trigger: 0.5 });
    expect(half[1]).toBeGreaterThan(rest[1]);
    expect(half[1]).toBeLessThan(1);
  });

  it('points, puts the thumb up and opens the hand when fingers leave the buttons', () => {
    expect(fingersOfController({ ...held, squeeze: 1, hasIndex: false })[1]).toBeLessThan(0.1);
    const [thumb, ...others] = fingersOfController({ trigger: 1, squeeze: 1, hasIndex: true, hasThumb: false });
    expect(thumb).toBe(0);
    expect(others).toEqual([1, 1, 1, 1]);
    for (const bend of fingersOfController({ ...held, hasIndex: false, hasThumb: false })) expect(bend).toBeLessThan(0.2);
  });

  it('just holds on when the controller does not feel the fingers', () => {
    expect(fingersOfController({ ...held, hasIndex: null, hasThumb: null })).toEqual(fingersOfController(held));
  });
});

describe('fingersOfHand', () => {
  /** A finger that looks to -z and turns down by `turn` at each of its three joints. */
  const finger = (x: number, turn: number): Point[] => {
    const joints: Point[] = [{ x, y: 0, z: 0 }];
    for (const [i, size] of [0.06, 0.04, 0.025, 0.02].entries()) {
      const { y, z } = joints[i];
      joints.push({ x, y: y - size * Math.sin(turn * i), z: z - size * Math.cos(turn * i) });
    }
    return joints;
  };
  const hand = (turns: number[], thumbTip: Point) => ({ fingers: turns.map((turn, i) => finger(-0.02 * i, turn)), thumbTip });

  it('tells each finger apart', () => {
    const [thumb, index, middle, ring, little] = fingersOfHand(hand([0, 1.3, 0.65, 0], { x: 0.07, y: 0, z: -0.05 }));
    expect(thumb).toBeLessThan(0.1);
    expect(index).toBeCloseTo(0);
    expect(middle).toBeCloseTo(1);
    expect(ring).toBeCloseTo(0.5);
    expect(little).toBeCloseTo(0);
  });

  it('sees the thumb across the palm', () => {
    expect(fingersOfHand(hand([0, 0, 0, 0], { x: -0.02, y: -0.02, z: -0.055 }))[0]).toBe(1);
  });
});

describe('older versions', () => {
  it('see a hand as closed as it is, and are seen with all their fingers alike', () => {
    expect(gripOf([0, 0, 1, 1, 1])).toBe(1);
    expect(gripOf(fingersOfGrip(0.6))).toBeCloseTo(0.6);
  });
});

describe('FingerSprings', () => {
  it('starts where the fingers are, and gets to where they go, at any pace', () => {
    for (const seconds of [1 / 120, 1 / 72, 0.1]) {
      const springs = new FingerSprings();
      expect([...springs.follow([0, 0, 0, 0, 0], seconds)]).toEqual([0, 0, 0, 0, 0]);
      for (let time = 0; time < 0.5; time += seconds) for (const bend of springs.follow([1, 1, 1, 1, 1], seconds)) expect(bend).toBeLessThan(1.05);
      for (const bend of springs.follow([1, 1, 1, 1, 1], seconds)) expect(bend).toBeCloseTo(1, 2);
    }
  });
});
