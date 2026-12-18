import { describe, expect, it } from 'vitest';
import { projectPointerToCourt } from './pong-vr-model.helper';

describe('projectPointerToCourt', () => {
  const rect = { left: 100, top: 50, width: 800, height: 400 };

  it('maps the canvas center to the plane center', () => {
    const p = projectPointerToCourt(500, 250, rect, 62, 2.35);
    expect(p?.x).toBeCloseTo(0, 6);
    expect(p?.y).toBeCloseTo(0, 6);
  });

  it('maps the top-right corner to the visible frustum edge', () => {
    const halfH = 2 * Math.tan((45 * Math.PI) / 180); // fov 90, distance 2
    const p = projectPointerToCourt(900, 50, rect, 90, 2);
    expect(p?.y).toBeCloseTo(halfH, 6);
    expect(p?.x).toBeCloseTo(halfH * 2, 6);
  });

  it('uses the given rect, so a fullscreen canvas maps the same relative point', () => {
    const embedded = projectPointerToCourt(300, 150, { left: 0, top: 0, width: 600, height: 300 }, 62, 2.35);
    const fullscreen = projectPointerToCourt(960, 540, { left: 0, top: 0, width: 1920, height: 1080 }, 62, 2.35);
    expect(embedded?.x).toBeCloseTo(0, 6);
    expect(fullscreen?.x).toBeCloseTo(0, 6);
    const right = projectPointerToCourt(1920, 540, { left: 0, top: 0, width: 1920, height: 1080 }, 62, 2.35);
    expect(right!.x).toBeGreaterThan(0);
  });

  it('returns null for an empty rect', () => {
    expect(projectPointerToCourt(0, 0, { left: 0, top: 0, width: 0, height: 0 }, 62, 2)).toBeNull();
  });
});
