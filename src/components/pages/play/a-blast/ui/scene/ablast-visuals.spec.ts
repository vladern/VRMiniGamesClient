import { describe, expect, it } from 'vitest';
import { enemyHaloMaterial, enemyLook, explosionRings } from './ablast-visuals';
import { ABLAST_NEON } from './ablast-visuals.constants';

describe('ablast-visuals', () => {
  it('maps light enemies to the drone and heavy ones to the brute model', () => {
    expect(enemyLook('scout').model).toBe('url(/models/ablast/drone.glb)');
    expect(enemyLook('striker').model).toBe('url(/models/ablast/drone.glb)');
    expect(enemyLook('heavy').model).toBe('url(/models/ablast/brute.glb)');
    expect(enemyLook('warden').model).toBe('url(/models/ablast/warden.glb)');
    expect(enemyLook('hive').model).toBe('url(/models/ablast/hive.glb)');
  });

  it('scales the boss largest and the striker smallest', () => {
    const scales = (['scout', 'striker', 'heavy', 'hive'] as const).map((t) => enemyLook(t).scale);
    expect(Math.max(...scales)).toBe(enemyLook('hive').scale);
    expect(Math.min(...scales)).toBe(enemyLook('striker').scale);
  });

  it('halo prioritises hit flash over charging over the type accent', () => {
    expect(enemyHaloMaterial({ type: 'scout', hitFlash: 0.1, isCharging: true })).toContain('color: #ffffff');
    expect(enemyHaloMaterial({ type: 'scout', hitFlash: 0, isCharging: true })).toContain(`color: ${ABLAST_NEON.danger}`);
    expect(enemyHaloMaterial({ type: 'warden', hitFlash: 0, isCharging: false })).toContain(`color: ${ABLAST_NEON.violet}`);
    expect(enemyHaloMaterial({ type: 'warden', hitFlash: 0, isCharging: false })).toContain('depthWrite: false');
  });

  it('explosion rings grow and fade over their lifetime', () => {
    const start = explosionRings(0, 0.6, 1);
    const end = explosionRings(0.6, 0.6, 1);
    expect(start.core.opacity).toBe(1);
    expect(end.core.opacity).toBe(0);
    expect(end.shock.opacity).toBe(0);
    expect(end.core.radiusOuter).toBeGreaterThan(start.core.radiusOuter);
    expect(end.shock.radiusInner).toBeGreaterThan(end.core.radiusOuter);
    expect(start.core.radiusOuter).toBeGreaterThan(start.core.radiusInner);
  });

  it('explosion rings clamp out-of-range ages and survive maxAge 0', () => {
    expect(explosionRings(-1, 0.6, 1)).toEqual(explosionRings(0, 0.6, 1));
    expect(explosionRings(5, 0.6, 1)).toEqual(explosionRings(0.6, 0.6, 1));
    expect(explosionRings(0, 0, 1).core.opacity).toBe(0);
  });
});
