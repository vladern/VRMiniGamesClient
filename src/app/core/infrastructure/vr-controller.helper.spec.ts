import { describe, expect, it } from 'vitest';
import { intersectRayWithZPlane, readXrThumbstick } from './vr-controller.helper';

describe('vr-controller helper', () => {
  it('intersects a forward-pointing controller ray with the Pong player Z plane', () => {
    const hit = intersectRayWithZPlane(
      { x: 0.2, y: 1.4, z: 0.1 },
      { x: 0.1, y: 0.05, z: -1 },
      -2.2
    );
    expect(hit).not.toBeNull();
    // t = (-2.2 - 0.1) / -1 = 2.3
    expect(hit!.x).toBeCloseTo(0.2 + 0.1 * 2.3, 4);
    expect(hit!.y).toBeCloseTo(1.4 + 0.05 * 2.3, 4);
  });

  it('returns null when controller ray points away from the Z plane', () => {
    const hit = intersectRayWithZPlane(
      { x: 0, y: 1.5, z: 0 },
      { x: 0, y: 0, z: 1 },
      -2.2
    );
    expect(hit).toBeNull();
  });

  it('reads xr-standard thumbstick axes[2..3] and applies deadzone', () => {
    expect(readXrThumbstick([0.05, 0.02, -0.8, 0.6])).toEqual({ x: -0.8, y: 0.6 });
    expect(readXrThumbstick([0.1, -0.1, 0.15, -0.2])).toEqual({ x: 0, y: 0 });
    expect(readXrThumbstick([-0.9, 0.5])).toEqual({ x: -0.9, y: 0.5 });
  });
});
