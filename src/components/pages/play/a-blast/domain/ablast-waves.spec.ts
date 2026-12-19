import { describe, expect, it } from 'vitest';
import { ABLAST_WAVES, sectorOf, waveSpec, waveSpecFor } from './ablast-waves';

describe('ablast waves', () => {
  it('has three sectors that each end with their own boss', () => {
    expect(ABLAST_WAVES).toHaveLength(9);
    const bosses = ABLAST_WAVES.filter((w) => w.kind === 'boss');
    expect(bosses.map((w) => w.roster[0])).toEqual(['brute', 'warden', 'hive']);
    expect(ABLAST_WAVES.map((w) => w.kind === 'boss')).toEqual([false, false, true, false, false, true, false, false, true]);
    expect([1, 3, 4, 6, 7, 9, 12].map(sectorOf)).toEqual([0, 0, 1, 1, 2, 2, 2]);
  });

  it('ramps the normal waves without walls', () => {
    const normal = ABLAST_WAVES.filter((w) => w.kind === 'normal');
    for (let i = 1; i < normal.length; i++) {
      expect(normal[i].roster.length).toBeGreaterThanOrEqual(normal[i - 1].roster.length);
      expect(normal[i].field).toBeGreaterThanOrEqual(normal[i - 1].field);
      expect(normal[i].squadGap).toBeLessThan(normal[i - 1].squadGap);
      expect(normal[i].fireRate - normal[i - 1].fireRate).toBeGreaterThan(0);
      expect(normal[i].fireRate - normal[i - 1].fireRate).toBeLessThanOrEqual(0.11);
    }
  });

  it('only uses known enemies and always offers a weapon', () => {
    for (const w of ABLAST_WAVES) {
      expect(w.roster.every(Boolean)).toBe(true);
      expect(w.drops.length).toBeGreaterThan(0);
    }
  });

  it('repeats the hardest normal wave past the table and ends short games with a boss', () => {
    expect(waveSpec(14)).toBe(ABLAST_WAVES[7]);
    expect(waveSpecFor(2, 2).kind).toBe('boss');
    expect(waveSpecFor(1, 2)).toBe(ABLAST_WAVES[0]);
  });
});
