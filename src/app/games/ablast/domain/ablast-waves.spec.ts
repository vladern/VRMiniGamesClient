import { describe, expect, it } from 'vitest';
import { ABLAST_WAVES, waveSpec, waveSpecFor } from './ablast-waves';

describe('ablast waves', () => {
  it('has a 10-wave campaign with bosses on waves 5 and 10', () => {
    expect(ABLAST_WAVES).toHaveLength(10);
    expect(ABLAST_WAVES.map((w) => w.kind)).toEqual([
      'normal', 'normal', 'normal', 'normal', 'warden', 'normal', 'normal', 'normal', 'normal', 'hive',
    ]);
  });

  it('ramps pressure monotonically and gently', () => {
    for (let i = 1; i < ABLAST_WAVES.length; i++) {
      const a = ABLAST_WAVES[i - 1];
      const b = ABLAST_WAVES[i];
      expect(b.fireRate).toBeGreaterThanOrEqual(a.fireRate);
      expect(b.shotSpeed).toBeGreaterThanOrEqual(a.shotSpeed);
      expect(b.fireRate - a.fireRate).toBeLessThanOrEqual(0.06);
      expect(b.shotSpeed - a.shotSpeed).toBeLessThanOrEqual(0.06);
    }
  });

  it('introduces at most one new enemy type per wave', () => {
    const seen = new Set<string>();
    for (const w of ABLAST_WAVES) {
      const fresh = new Set(w.roster.filter((t) => !seen.has(t)));
      expect(fresh.size).toBeLessThanOrEqual(1);
      w.roster.forEach((t) => seen.add(t));
    }
  });

  it('keeps the first waves gentle', () => {
    expect(ABLAST_WAVES[0].roster.every((t) => t === 'scout')).toBe(true);
    expect(ABLAST_WAVES[0].maxShots).toBeLessThanOrEqual(2);
    expect(ABLAST_WAVES[0].field).toBeLessThanOrEqual(3);
  });

  it('repeats the hardest normal wave past the table and ends short games with a boss', () => {
    expect(waveSpec(14)).toBe(ABLAST_WAVES[8]);
    expect(waveSpecFor(2, 2).kind).toBe('warden');
    expect(waveSpecFor(1, 2)).toBe(ABLAST_WAVES[0]);
  });
});
