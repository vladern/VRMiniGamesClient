import { describe, expect, it } from 'vitest';
import { fanDirections, normalize, weaponSpec } from './ablast-weapons';
import { WEAPONS } from './ablast-weapons.constants';

const angleDeg = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  (Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) * 180) / Math.PI;

describe('ablast weapons', () => {
  it('pulse matches the original blaster bolt', () => {
    expect(WEAPONS.pulse).toMatchObject({ cooldown: 0.16, bolts: 1, speed: 32, radius: 0.26, damage: 1 });
  });

  it('only rail pierces and it hits hardest', () => {
    expect(Object.values(WEAPONS).filter((w) => w.pierce).map((w) => w.id)).toEqual(['rail']);
    expect(WEAPONS.rail.damage).toBeGreaterThan(WEAPONS.pulse.damage);
  });

  it('weaponSpec falls back to pulse', () => {
    expect(weaponSpec('nope' as never).id).toBe('pulse');
  });

  it('normalize handles zero vectors', () => {
    expect(normalize({ x: 0, y: 0, z: 0 })).toEqual({ x: 0, y: 0, z: -1 });
  });

  it('single bolt keeps the aim direction', () => {
    const [d] = fanDirections({ x: 0, y: 0, z: -3 }, 1, 16);
    expect(d.z).toBeCloseTo(-1);
  });

  it('fans three bolts symmetrically and horizontally around the aim', () => {
    const aim = normalize({ x: 0.3, y: 0.2, z: -1 });
    const dirs = fanDirections(aim, 3, 16);
    expect(dirs).toHaveLength(3);
    expect(angleDeg(dirs[1], aim)).toBeCloseTo(0, 4);
    expect(angleDeg(dirs[0], aim)).toBeCloseTo(8, 3);
    expect(angleDeg(dirs[2], aim)).toBeCloseTo(8, 3);
    expect(angleDeg(dirs[0], dirs[2])).toBeCloseTo(16, 3);
    for (const d of dirs) expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 6);
    // Level aim: the fan stays level (no vertical drift).
    for (const d of fanDirections({ x: 0, y: 0, z: -1 }, 3, 16)) expect(d.y).toBeCloseTo(0, 6);
  });

  it('works when aiming straight up', () => {
    const dirs = fanDirections({ x: 0, y: 1, z: 0 }, 3, 20);
    expect(angleDeg(dirs[0], dirs[2])).toBeCloseTo(20, 3);
  });
});
