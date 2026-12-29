import { describe, expect, it } from 'vitest';
import { parallax } from '../parallax';
import { closeScreen } from './close-screen';
import { screenShape } from './screen-shape';

describe('closeScreen', () => {
  const eyes = { x: 1, y: 2.4, z: 10 };
  const far = screenShape(16 / 9, { size: 0, nearer: 0 });
  const near = closeScreen(far, eyes);

  it('looks as big and is in the same direction', () => {
    const distance = Math.hypot(near.x - eyes.x, near.z - eyes.z);
    expect(distance).toBeCloseTo(2);
    expect(near.width / distance).toBeCloseTo(far.width / Math.hypot(far.x - eyes.x, far.z - eyes.z));
    expect((near.centerY - eyes.y) / (near.z - eyes.z)).toBeCloseTo((far.centerY - eyes.y) / (far.z - eyes.z));
    expect(near.width / near.radius).toBeCloseTo(far.width / far.radius);
  });

  it('leaves most of the depth behind the screen, where a far one puts it in front', () => {
    const strongest = { intensity: 1, screenPlane: 0.85 };
    expect(parallax({ ...strongest, viewing: { widthMeters: far.width, distanceMeters: 10 } }).screenPlane).toBeLessThan(0.25);
    const { separation, screenPlane } = parallax({ ...strongest, viewing: { widthMeters: near.width, distanceMeters: 2 } });
    expect(screenPlane).toBeGreaterThan(0.6);
    expect(separation).toBeGreaterThan(0.05);
  });
});
