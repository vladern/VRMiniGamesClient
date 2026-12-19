import { describe, expect, it } from 'vitest';
import { buildTintCacheKey } from '../../../../../shared/aframe/aframe-model-tint.helper';
import {
  buildCenterDashes,
  handToTable,
  projectPointerToTable,
  resolvePongBallPalette,
  slideHandIntoZone,
  tableTopFromHand,
} from './pong-vr-model.helper';
import { P1_Z_MAX, P1_Z_MIN, TABLE_HALF_L, TABLE_HALF_W } from '../../domain/table-pong.constants';
import { DEFAULT_TABLE_TOP_Y, MAX_TABLE_TOP_Y, MIN_TABLE_TOP_Y, TABLE_CENTER_Z } from './pong-vr-model.constants';

describe('pong-vr-model.helper & aframe-model-tint.helper', () => {
  it('resolves distinct high-contrast palettes for normal, curve, and smash shots', () => {
    const normal = resolvePongBallPalette(null);
    const curve = resolvePongBallPalette('curve');
    const smash = resolvePongBallPalette('smash');

    expect(normal.coreEmissive).toBe('#ffffff');
    expect(curve.coreEmissive).toBe('#00f5d4');
    expect(smash.coreEmissive).toBe('#ff2e97');
    expect(curve.intensity).toBeGreaterThan(normal.intensity);
    expect(smash.intensity).toBeGreaterThan(normal.intensity);
  });

  it('places the table in front of the player with its near edge out of the body', () => {
    expect(TABLE_CENTER_Z + TABLE_HALF_L).toBeLessThan(-0.2);
    expect(DEFAULT_TABLE_TOP_Y).toBeGreaterThan(MIN_TABLE_TOP_Y);
  });

  it('recalibrates the table height just under the hand, clamped', () => {
    expect(tableTopFromHand(0.95)).toBeCloseTo(0.9);
    expect(tableTopFromHand(0.1)).toBe(MIN_TABLE_TOP_Y);
    expect(tableTopFromHand(3)).toBe(MAX_TABLE_TOP_Y);
  });

  it('leaves the paddle under the hand while the hand is inside the zone', () => {
    const mid = (P1_Z_MIN + P1_Z_MAX) / 2;
    const r = slideHandIntoZone(mid, 0);
    expect(r.z).toBeCloseTo(mid);
    expect(r.offset).toBeCloseTo(0);
  });

  it('moves the paddle forward at once when the player pushes from behind the zone', () => {
    const rest = slideHandIntoZone(P1_Z_MAX + 0.25, 0);
    expect(rest.z).toBe(P1_Z_MAX);
    const pushed = slideHandIntoZone(P1_Z_MAX + 0.15, rest.offset);
    expect(pushed.z).toBeCloseTo(P1_Z_MAX - 0.1);
  });

  it('moves the paddle back at once after reaching past the front of the zone', () => {
    const far = slideHandIntoZone(P1_Z_MIN - 0.3, 0);
    expect(far.z).toBe(P1_Z_MIN);
    expect(slideHandIntoZone(P1_Z_MIN - 0.2, far.offset).z).toBeCloseTo(P1_Z_MIN + 0.1);
  });

  it('maps a hand to table space', () => {
    const p = handToTable({ x: 0.1, z: TABLE_CENTER_Z + 0.8 });
    expect(p.x).toBeCloseTo(0.1);
    expect(p.z).toBeCloseTo(0.8);
  });

  it('builds a symmetric dashed center line inside the table', () => {
    const xs = buildCenterDashes();
    expect(xs.length).toBeGreaterThan(5);
    expect(xs[0]).toBeCloseTo(-xs[xs.length - 1], 3);
    expect(Math.max(...xs.map(Math.abs))).toBeLessThan(TABLE_HALF_W);
  });

  it('projects the pointer onto the table plane', () => {
    const rect = { left: 0, top: 0, width: 800, height: 400 };
    const camera = { y: 1.35, z: 0.15, pitchDeg: -33, fovDeg: 62 };
    const center = projectPointerToTable(400, 200, rect, camera, 0.8);
    expect(center).not.toBeNull();
    expect(center!.x).toBeCloseTo(0, 6);
    // Looking 33 degrees down from 0.55 m above the table lands ~0.85 m ahead.
    const expectedZ = camera.z - 0.55 / Math.tan((33 * Math.PI) / 180) - TABLE_CENTER_Z;
    expect(center!.z).toBeCloseTo(expectedZ, 4);
    const lower = projectPointerToTable(400, 390, rect, camera, 0.8)!;
    expect(lower.z).toBeGreaterThan(center!.z);
    const right = projectPointerToTable(790, 200, rect, camera, 0.8)!;
    expect(right.x).toBeGreaterThan(0);
  });

  it('returns null when the ray never reaches the table', () => {
    const rect = { left: 0, top: 0, width: 800, height: 400 };
    expect(projectPointerToTable(400, 0, rect, { y: 1.35, z: 0, pitchDeg: 0, fovDeg: 62 }, 0.8)).toBeNull();
    expect(projectPointerToTable(0, 0, { left: 0, top: 0, width: 0, height: 0 }, { y: 1, z: 0, pitchDeg: -30, fovDeg: 60 }, 0.8)).toBeNull();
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
