import { describe, expect, it } from 'vitest';
import { buildArenaLayout } from './volley-arena-layout';
import { ARENA_BODY_COLORS, ARENA_STICK_COLORS } from './volley-arena-layout.constants';

describe('buildArenaLayout', () => {
  const center = { x: 0, z: -1.22 };
  const layout = buildArenaLayout({ center });

  it('is deterministic for a seed', () => {
    const again = buildArenaLayout({ center });
    expect(again.seats.length).toBe(layout.seats.length);
    expect(again.seats[10]).toEqual(layout.seats[10]);
    expect(buildArenaLayout({ center, seed: 99 }).seats[10]).not.toEqual(layout.seats[10]);
  });

  it('fills the stands with a crowd sized for a standalone headset', () => {
    expect(layout.seats.length).toBeGreaterThan(250);
    expect(layout.seats.length).toBeLessThan(700);
  });

  it('keeps every spectator outside the deck and on a rising tier', () => {
    for (const s of layout.seats) {
      const r = Math.hypot(s.x - center.x, s.z - center.z);
      expect(r).toBeGreaterThan(layout.tiers[0].radius);
      expect(s.y).toBeGreaterThan(0);
    }
    for (let i = 1; i < layout.tiers.length; i++) {
      expect(layout.tiers[i].height).toBeGreaterThan(layout.tiers[i - 1].height);
      expect(layout.tiers[i].radius).toBeGreaterThan(layout.tiers[i - 1].radius);
    }
  });

  it('leaves the gap of the stands behind the player', () => {
    const behind = layout.seats.filter((s) => s.z > center.z + 5 && Math.abs(s.x - center.x) < 1.5);
    expect(behind.length).toBe(0);
    const inFront = layout.seats.filter((s) => s.z < center.z - 5 && Math.abs(s.x - center.x) < 1.5);
    expect(inFront.length).toBeGreaterThan(0);
  });

  it('turns spectators towards the arena center', () => {
    const s = layout.seats[0];
    const fx = Math.sin(s.rotY);
    const fz = Math.cos(s.rotY);
    const toCenter = { x: center.x - s.x, z: center.z - s.z };
    const len = Math.hypot(toCenter.x, toCenter.z);
    expect(fx * (toCenter.x / len) + fz * (toCenter.z / len)).toBeGreaterThan(0.99);
  });

  it('uses valid palette indexes and gives part of the crowd light sticks', () => {
    const sticks = layout.seats.filter((s) => s.stick >= 0).length;
    expect(sticks / layout.seats.length).toBeGreaterThan(0.3);
    for (const s of layout.seats) {
      expect(s.body).toBeLessThan(ARENA_BODY_COLORS.length);
      expect(s.stick).toBeLessThan(ARENA_STICK_COLORS.length);
    }
  });

  it('places the skyline beyond the stands', () => {
    const outer = layout.tiers[layout.tiers.length - 1].radius + layout.tiers[layout.tiers.length - 1].depth;
    for (const b of layout.buildings) {
      expect(Math.hypot(b.x - center.x, b.z - center.z)).toBeGreaterThan(outer + 10);
      expect(b.height).toBeGreaterThan(5);
    }
  });
});
