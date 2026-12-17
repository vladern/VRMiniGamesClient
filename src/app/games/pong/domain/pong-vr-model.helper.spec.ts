import { describe, expect, it } from 'vitest';
import { buildTintCacheKey } from '../../../core/infrastructure/aframe-model-tint.helper';
import {
  PONG_GLB_ASSETS,
  buildPongPylonLayout,
  resolvePongBallPalette,
} from './pong-vr-model.helper';

describe('pong-vr-model.helper & aframe-model-tint.helper', () => {
  it('declares all required low-poly GLB assets with valid public paths', () => {
    expect(PONG_GLB_ASSETS.map((a) => a.id)).toEqual([
      'pong-model-racket',
      'pong-model-ball',
      'pong-model-pylon',
      'shared-model-avatar',
    ]);
    for (const asset of PONG_GLB_ASSETS) {
      expect(asset.src.startsWith('/models/')).toBe(true);
      expect(asset.src.endsWith('.glb')).toBe(true);
    }
  });

  it('places 4 symmetrical corner pylons flanking the 3D court', () => {
    const pylons = buildPongPylonLayout();
    expect(pylons).toHaveLength(4);
    const xs = pylons.map((p) => Number(p.position.split(' ')[0]));
    expect(xs[0]).toBeCloseTo(-xs[1], 3);
    expect(xs[2]).toBeCloseTo(-xs[3], 3);
    expect(xs[0]).toBeLessThan(0);
    expect(xs[1]).toBeGreaterThan(0);
  });

  it('resolves distinct high-contrast palettes for normal, curve, and smash shots', () => {
    const normal = resolvePongBallPalette(null);
    const curve = resolvePongBallPalette('curve');
    const smash = resolvePongBallPalette('smash');

    expect(normal.coreEmissive).toBe('#ffb703');
    expect(curve.coreEmissive).toBe('#00f5d4');
    expect(smash.coreEmissive).toBe('#ff2e97');
    expect(curve.intensity).toBeGreaterThan(normal.intensity);
    expect(smash.intensity).toBeGreaterThan(normal.intensity);
  });

  it('produces stable cache keys for shared Three.js materials', () => {
    const a = buildTintCacheKey({
      color: '#00f5d4',
      intensity: 0.75,
      opacity: 1,
      metalness: 0.55,
      roughness: 0.32,
    });
    const b = buildTintCacheKey({
      color: '#00f5d4',
      emissive: '#00f5d4',
      intensity: 0.75,
      opacity: 1,
      metalness: 0.55,
      roughness: 0.32,
      wireframe: false,
    });
    const c = buildTintCacheKey({
      color: '#ff2e97',
      intensity: 0.75,
      opacity: 1,
      metalness: 0.55,
      roughness: 0.32,
    });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
