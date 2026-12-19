import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { accuracy, formatTime, runRank } from '../../domain/ablast-report';
import { bossTrack, musicIntensity } from './ablast-sectors';
import { drawVisor, isShieldLow } from './ablast-visor';
import type { VisorModel } from './ablast-visor.types';
import { VISOR_H, VISOR_W } from './ablast-visor.constants';
import { PROP_SPOTS, SECTORS } from './ablast-sectors.constants';

const enemy = (over: object) => ({ maxHp: 1, ...over }) as never;

describe('ablast sectors', () => {
  it('every sector has its own sky, colour and music, and the files exist', () => {
    for (const key of ['sky', 'accent', 'track'] as const) expect(new Set(SECTORS.map((s) => s[key])).size).toBe(3);
    const files = SECTORS.flatMap((s) => [s.sky, ...(s.prop ? [s.prop] : [])]);
    const tracks = [...SECTORS.map((s) => s.track), bossTrack('brute'), bossTrack('hive'), 'victory'];
    expect(new Set(tracks).size).toBe(6);
    for (const t of tracks) files.push(`/ablast/music/${t}-base.ogg`, `/ablast/music/${t}-intense.ogg`);
    for (const f of files) expect(existsSync(`public${f}`), f).toBe(true);
  });

  it('keeps the props behind the enemies', () => {
    for (const [x, y, z] of PROP_SPOTS) expect(Math.hypot(x, y, z)).toBeGreaterThan(35);
  });

  it('music follows the crowd, the danger and the boss phase', () => {
    const at = (enemies: never[], health = 8) => musicIntensity({ enemies, health, maxHealth: 8 });
    expect(at([])).toBe(0);
    expect(at([enemy({}), enemy({})])).toBeLessThan(at(Array.from({ length: 5 }, () => enemy({}))));
    expect(at([enemy({})], 2)).toBeGreaterThan(at([enemy({})]));
    expect(at([enemy({ maxHp: 240 })])).toBe(0.5);
    expect(at([enemy({ maxHp: 240, bossPhase: 2 })])).toBe(1);
  });
});

describe('ablast report', () => {
  const run = { hitsTaken: 0, shotsFired: 100, shotsHit: 70, time: 125, enemiesKilled: 10, score: 1 };
  it('ranks by hits taken, then aim', () => {
    expect(runRank(run)).toBe('S');
    expect(runRank({ ...run, hitsTaken: 10 })).toBe('S');
    expect(runRank({ ...run, hitsTaken: 10, shotsHit: 20 })).toBe('A');
    expect(runRank({ ...run, hitsTaken: 40, shotsHit: 20 })).toBe('C');
  });
  it('formats time and never exceeds 100% accuracy', () => {
    expect(formatTime(125.9)).toBe('2:05');
    expect(accuracy({ shotsFired: 2, shotsHit: 5 })).toBe(100);
  });
});

describe('ablast visor', () => {
  const model: VisorModel = {
    boot: 1, accent: '#00f5d4', playing: true, shield: 8, maxShield: 8, score: 1234, combo: 3, sector: 'EMBER FOUNDRY', wave: 4,
    maxWaves: 9, left: 12, weapon: { label: 'SPREAD', color: '#ffb703', frac: 0.5, secs: 6, top: false }, boss: null, message: null, hint: null, panel: null,
  };
  /** Records drawn text with its estimated box. */
  const draw = (m: VisorModel) => {
    const texts: { s: string; left: number; right: number; y: number }[] = [];
    const ctx = new Proxy({ font: '', textAlign: 'left' } as Record<string, unknown>, {
      get: (t, k: string) =>
        k === 'fillText'
          ? (s: string, x: number, y: number) => {
              const w = s.length * parseFloat(/([\d.]+)px/.exec(String(t['font']))![1]) * 0.6;
              const left = t['textAlign'] === 'center' ? x - w / 2 : t['textAlign'] === 'right' ? x - w : x;
              texts.push({ s, left, right: left + w, y });
            }
          : k in t ? t[k] : () => undefined,
      set: (t, k: string, v) => ((t[k] = v), true),
    });
    drawVisor(ctx as unknown as CanvasRenderingContext2D, m);
    return texts;
  };

  it('shows score, weapon, shield and wave, all inside the screen', () => {
    const boss = { name: 'HIVE MOTHER', pct: 0.4, marks: [0.66, 0.33], shielded: false };
    const panel = { title: 'MISSION COMPLETE', color: '#fff', rank: 'S', rows: [['HITS TAKEN', '12'], ['SCORE', '123456']] as [string, string][], prompt: 'PULL TRIGGER TO PLAY AGAIN' };
    const message = { title: 'HIVE MOTHER DESTROYED', sub: 'THE SWARM IS FALLING', color: '#fff' };
    expect(draw(model).map((t) => t.s)).toEqual(expect.arrayContaining(['001234', 'SPREAD', '6s', '8', '12 HOSTILES']));
    for (const m of [model, { ...model, boss, message }, { ...model, boss: { ...boss, shielded: true }, hint: 'SIDESTEP OR DUCK' }, { ...model, panel }]) {
      for (const t of draw(m)) {
        expect(t.left, t.s).toBeGreaterThanOrEqual(0);
        expect(t.right, t.s).toBeLessThanOrEqual(VISOR_W);
        expect(t.y).toBeLessThan(VISOR_H);
      }
    }
  });

  it('warns when the shield is low', () => {
    expect(isShieldLow({ ...model, shield: 3 })).toBe(false);
    expect(isShieldLow({ ...model, shield: 2 })).toBe(true);
    expect(draw({ ...model, shield: 2 }).some((t) => t.s === 'SHIELD CRITICAL')).toBe(true);
  });
});
