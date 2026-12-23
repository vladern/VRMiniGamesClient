import { describe, expect, it } from 'vitest';
import { distance } from '../../../domain/engine/vec';
import { kneeAt } from './leg-bend';

const HIP = { x: 0, y: 1, z: 0 };
const BACK = { x: 0, y: 0, z: -1 };

describe('kneeAt', () => {
  it('keeps the length of both bones and bends to the side it is told', () => {
    const ankle = { x: 0.1, y: 0.1, z: 0.3 };
    const knee = kneeAt(HIP, ankle, 0.55, 0.6, BACK);
    expect(distance(HIP, knee)).toBeCloseTo(0.55);
    expect(distance(knee, ankle)).toBeCloseTo(0.6);
    expect(knee.z).toBeLessThan(0);
  });

  it('stretches the leg to a foot that is too far', () => {
    const knee = kneeAt(HIP, { x: 0, y: -2, z: 0 }, 0.55, 0.6, BACK);
    expect(distance(HIP, knee)).toBeCloseTo(0.55);
  });
});
