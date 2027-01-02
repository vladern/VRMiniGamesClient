import { describe, expect, it } from 'vitest';
import { deflectorPose } from './ablast-deflector-pose';

describe('deflectorPose', () => {
  it('puts the disc ahead of the hand, facing where it aims', () => {
    const pose = deflectorPose({ origin: { x: 1, y: 1.2, z: 0 }, dir: { x: 0, y: 0, z: -4 } }, 'left');
    expect(pose.center.x).toBe(1);
    expect(pose.center.z).toBeCloseTo(-0.18);
    expect(pose.normal.z).toBe(-1);
  });

  it('is bigger and further away on a flat screen', () => {
    const ray = { origin: { x: 0, y: 1.6, z: 0 }, dir: { x: 0, y: 0, z: -1 } };
    expect(deflectorPose(ray, 'desktop').radius).toBeGreaterThan(deflectorPose(ray, 'right').radius);
    expect(deflectorPose(ray, 'desktop').center.z).toBeLessThan(-1);
  });
});
