import { describe, expect, it } from 'vitest';
import { BANNER_S, BOMB_MIN_MULTIPLIER, COUNT_S, MIN_BIRTH_R, START_SHIELDS } from './pocket-ace.constants';
import { PocketAceEngine } from './pocket-ace.engine';
import { arcadeWave } from './engine/arcade-waves';
import { seededRandom } from './engine/rng';
import { distance, normalize, sub } from './engine/vec';
import type { EnemyKind, PocketAceEvent, WaveSpec } from './pocket-ace.types';

const DT = 1 / 60;
const only = (kind: EnemyKind, rest: Partial<WaveSpec> = {}): WaveSpec[] => [
  { name: 'TEST', groups: [{ kind, count: 1, everyS: 0, delayS: 0 }], ...rest },
];

function run(engine: PocketAceEngine, seconds: number, each?: () => void): PocketAceEvent[] {
  const events: PocketAceEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    each?.();
    events.push(...engine.step(DT));
  }
  return events;
}

/** A run with one kind of enemy, already in place, and a ship that cannot be hurt. */
function facing(kind: EnemyKind, rest?: Partial<WaveSpec>): PocketAceEngine {
  const engine = new PocketAceEngine(4, only(kind, rest));
  engine.startGame();
  engine.setShip({ x: 0, y: 1.2, z: -0.45 }, { x: 0, y: 1, z: 0.1 });
  engine.getState().invulnerableS = 1e6;
  run(engine, BANNER_S + 2);
  return engine;
}

function aimAt(engine: PocketAceEngine, kind: EnemyKind): void {
  const { ship, enemies } = engine.getState();
  const target = enemies.find((e) => e.kind === kind);
  if (target) engine.setShip(ship.pos, normalize(sub(target.pos, ship.pos)));
}

describe('enemies', () => {
  it('warns where an enemy will come in before it does', () => {
    const engine = new PocketAceEngine(4, only('bloom'));
    engine.startGame();
    run(engine, BANNER_S - 0.5);
    const [arrival] = engine.getState().arrivals;
    expect(arrival.kind).toBe('bloom');
    run(engine, 0.55);
    expect(engine.getState().arrivals).toHaveLength(0);
    expect(distance(engine.getState().enemies[0].pos, arrival.pos)).toBeLessThan(0.3);
  });

  it('warns with a harmless line before the lasers of a scissor light up and reach the ship', () => {
    const engine = facing('scissor');
    const before = engine.getState().enemies[0].laser;
    expect(before === null || before.isWarning).toBe(true);
    engine.getState().invulnerableS = 0;
    const types = run(engine, 8).map((e) => e.type);
    expect(types.indexOf('laser')).toBeGreaterThanOrEqual(0);
    // The sweep goes through the place where the ship was, so standing still costs a shield.
    expect(types.indexOf('ship-hit')).toBeGreaterThan(types.indexOf('laser'));
  });

  it('fills the room with mines that burst by themselves', () => {
    const engine = facing('sower');
    run(engine, 3);
    expect(engine.getState().enemies.filter((e) => e.kind === 'mine').length).toBeGreaterThan(2);
    expect(engine.getState().bullets).toHaveLength(0);
    const events = run(engine, 5);
    expect(events.some((e) => e.type === 'volley' && e.kind === 'mine')).toBe(true);
  });

  it('only lets the warden be hit while it fires', () => {
    const engine = facing('warden');
    const events = run(engine, 8, () => aimAt(engine, 'warden'));
    const blocked = events.filter((e) => e.type === 'shield-hit').length;
    const hits = events.filter((e) => e.type === 'enemy-hit').length;
    expect(blocked).toBeGreaterThan(0);
    expect(hits).toBeGreaterThan(0);
  });

  it('stops the swarm of the hive once its pods are gone', () => {
    const engine = facing('hive', { boss: 'hive' });
    const state = engine.getState();
    expect(state.enemies.filter((e) => e.kind === 'pod')).toHaveLength(4);
    const swarm = { seen: false };
    const look = () => (swarm.seen ||= state.enemies.some((e) => e.kind === 'spark'));
    run(engine, 7, look);
    expect(swarm.seen).toBe(true);
    state.enemies = state.enemies.filter((e) => e.kind === 'hive');
    swarm.seen = false;
    run(engine, 13, look);
    expect(swarm.seen).toBe(false);
  });

  it('keeps the core of the reactor safe until its plates are gone', () => {
    const engine = facing('reactor', { boss: 'reactor' });
    const core = engine.getState().enemies.find((e) => e.kind === 'reactor');
    run(engine, 4, () => aimAt(engine, 'reactor'));
    expect(core?.hp).toBe(core?.maxHp);
    engine.getState().enemies = engine.getState().enemies.filter((e) => e.kind === 'reactor');
    run(engine, 2, () => aimAt(engine, 'reactor'));
    expect(core?.hp).toBeLessThan(core?.maxHp ?? 0);
  });

  it('never starts a bullet next to the ship', () => {
    const engine = facing('bloom');
    const [bloom] = engine.getState().enemies;
    const closest = { value: Infinity };
    run(engine, 4, () => {
      engine.setShip({ ...bloom.pos, z: bloom.pos.z + MIN_BIRTH_R / 2 }, { x: 0, y: 1, z: 0 });
      for (const b of engine.getState().bullets) closest.value = Math.min(closest.value, b.ageS < DT * 1.5 ? 0 : Infinity);
    });
    expect(closest.value).toBe(Infinity);
  });
});

describe('campaign', () => {
  it('counts the points of a wave before the next one', () => {
    const engine = new PocketAceEngine(7, [...only('spark'), ...only('spark')]);
    engine.startGame();
    let events: PocketAceEvent[] = [];
    while (!events.some((e) => e.type === 'wave-clear')) events = run(engine, DT, () => aimAt(engine, 'spark'));
    expect(engine.getState().banner).toBe('+1050\nNO DAMAGE +1000');
    expect(engine.getState().wave).toBe(0);
    run(engine, COUNT_S + 0.1);
    expect(engine.getState().wave).toBe(1);
  });

  it('pays a fast win over a boss, gives a shield back and slows down for a moment', () => {
    const engine = facing('prism', { boss: 'prism' });
    const state = engine.getState();
    state.shields = 1;
    state.enemies[0].hp = 1;
    const events = run(engine, 0.6, () => aimAt(engine, 'prism'));
    expect(events.map((e) => e.type)).toContain('boss-down');
    expect(engine.getState().shields).toBe(2);
    expect(engine.getState().banner).toContain('FAST +');
    expect(engine.timeScale()).toBeLessThan(1);
  });

  it('starts again from any sector, with the score at zero', () => {
    const engine = new PocketAceEngine(2);
    engine.startGame('campaign', 2);
    const { wave, sector, waveInSector, score, shields } = engine.getState();
    expect({ wave, sector, waveInSector, score, shields }).toEqual({
      wave: 10,
      sector: 2,
      waveInSector: 1,
      score: 0,
      shields: START_SHIELDS,
    });
  });
});

describe('arcade', () => {
  it('ends with a single hit', () => {
    const engine = new PocketAceEngine(2);
    engine.startGame('arcade');
    const { bullets, ship } = engine.getState();
    bullets.push({ id: 999, pos: { ...ship.pos }, vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false });
    expect(engine.step(DT).map((e) => e.type)).toContain('gameover');
  });

  it('grows the multiplier with each charge, and the bomb spends it', () => {
    const engine = new PocketAceEngine(2);
    engine.startGame('arcade');
    const state = engine.getState();
    expect(engine.special()).toEqual([]);
    state.pickups.push({ id: 900, pos: { ...state.ship.pos }, ageS: 0 });
    engine.step(DT);
    expect(state.multiplier).toBe(BOMB_MIN_MULTIPLIER);
    const { pos } = state.ship;
    const still = { vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false };
    state.bullets.push({ id: 901, pos: { ...pos, z: pos.z - 1 }, ...still }, { id: 902, pos: { ...pos, z: pos.z - 2 }, ...still });
    expect(engine.special()[0].type).toBe('bomb');
    expect(state.bullets.map((b) => b.id)).toEqual([902]);
    expect(state.multiplier).toBe(1);
  });

  it('gets harder and brings in new enemies', () => {
    const kinds = new Set<EnemyKind>();
    const size = (i: number) => arcadeWave(i, seededRandom(i)).groups.reduce((n, g) => n + g.count, 0);
    for (let i = 0; i < 30; i++) for (const g of arcadeWave(i, seededRandom(i)).groups) kinds.add(g.kind);
    expect([...kinds].sort()).toEqual(['bloom', 'fan', 'scissor', 'sower', 'spark', 'warden']);
    expect(arcadeWave(0, seededRandom(1)).groups.map((g) => g.kind)).toEqual(['spark']);
    expect(arcadeWave(5, seededRandom(1)).pace).toBeCloseTo(1.4);
    expect(size(0)).toBe(7);
  });
});
