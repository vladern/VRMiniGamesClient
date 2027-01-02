import { describe, expect, it } from 'vitest';
import type { AblastBullet, AblastEnemy, AblastPickup } from '../../domain/ablast.types';
import { assistAim, isOnTarget } from './aim-assist';

const at = (x: number, z: number, extra = {}) => ({ x, y: 0, z, radius: 0.5, ...extra });
const targets = (enemies: object[] = [], pickups: object[] = [], bullets: object[] = []) => ({
  enemies: enemies as AblastEnemy[],
  pickups: pickups as AblastPickup[],
  bullets: bullets as AblastBullet[],
});
const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -2 } };

describe('aim assist', () => {
  it('leaves the aim alone, as a unit vector, when nothing is near the line', () => {
    expect(assistAim(ray, targets([at(5, -5)]))).toEqual({ x: 0, y: 0, z: -1 });
    expect(isOnTarget(ray, targets())).toBe(false);
  });

  it('bends the shot to the closest target', () => {
    const dir = assistAim(ray, targets([at(0.6, -10)], [at(-0.5, -5)]));
    expect(dir.x).toBeCloseTo(-0.5 / Math.hypot(0.5, 5));
    expect(isOnTarget(ray, targets([at(0.6, -10)]))).toBe(true);
  });

  it('aims at enemy shots only when there is no other target', () => {
    const shot = at(0.5, -3, { fromPlayer: false });
    expect(assistAim(ray, targets([], [], [shot])).x).toBeGreaterThan(0);
    expect(assistAim(ray, targets([at(-0.5, -9)], [], [shot])).x).toBeLessThan(0);
    expect(assistAim(ray, targets([], [], [{ ...shot, fromPlayer: true }])).x).toBe(0);
    expect(assistAim(ray, targets([], [], [{ ...shot, solid: true }])).x).toBe(0);
  });

  it('ignores what is behind', () => {
    expect(assistAim(ray, targets([at(0.1, 4)]))).toEqual({ x: 0, y: 0, z: -1 });
  });
});
