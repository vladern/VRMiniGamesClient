import { describe, expect, it } from 'vitest';
import { STREET_Y } from '../volt-bow.constants';
import type { Arrow } from '../volt-bow.types';
import { bounceOff, tumble } from './arrow-tumble';

const at = { x: 0, y: STREET_Y + 1, z: -10 };
const arrow: Arrow = {
  id: 3, pos: at, vel: { x: 0, y: -3, z: -25 }, dir: { x: 0, y: -0.12, z: -0.993 }, turn: { x: 0, y: 0, z: 0 }, isCharged: false, from: at, ageS: 0.4, shot: 1,
};

describe('an arrow that bounces', () => {
  it('comes back much slower', () => {
    const { vel } = bounceOff(arrow, at, { x: 0, y: 0, z: 1 });
    expect(vel.z).toBeGreaterThan(3);
    expect(vel.z).toBeLessThan(10);
  });

  it('ends up lying still on the street', () => {
    const loose = bounceOff(arrow, at, { x: 0, y: 0, z: 1 });
    for (let i = 0; i < 300; i++) tumble(loose, 1 / 60);
    const before = { ...loose.pos };
    tumble(loose, 1 / 60);
    expect(loose.pos).toEqual(before);
    expect(loose.pos.y).toBeCloseTo(STREET_Y, 1);
    expect(loose.dir.y).toBeCloseTo(0, 1);
  });
});
