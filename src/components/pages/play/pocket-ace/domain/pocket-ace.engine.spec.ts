import { describe, expect, it } from 'vitest';
import { BANNER_S, OVERDRIVE_CHARGES, PICKUP_STOP_R, START_SHIELDS } from './pocket-ace.constants';
import { PocketAceEngine } from './pocket-ace.engine';
import type { PocketAceEvent, WaveSpec } from './pocket-ace.types';
import { distance, normalize, sub } from './engine/vec';

const DT = 1 / 60;
const ONE_SPARK: WaveSpec[] = [{ name: 'TEST', groups: [{ kind: 'spark', count: 1, everyS: 0, delayS: 0 }] }];
const ONE_BLOOM: WaveSpec[] = [{ name: 'TEST', groups: [{ kind: 'bloom', count: 1, everyS: 0, delayS: 0 }] }];

function run(engine: PocketAceEngine, seconds: number, each?: () => void): PocketAceEvent[] {
  const events: PocketAceEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    each?.();
    events.push(...engine.step(DT));
  }
  return events;
}

/** Points the ship at the first enemy, like a player would. */
function aimAtFirstEnemy(engine: PocketAceEngine): void {
  const { ship, enemies } = engine.getState();
  if (enemies[0]) engine.setShip(ship.pos, normalize(sub(enemies[0].pos, ship.pos)));
}

describe('PocketAceEngine', () => {
  it('starts in the menu and opens the first wave with a banner', () => {
    const engine = new PocketAceEngine();
    expect(engine.getState().status).toBe('menu');
    expect(engine.startGame()).toEqual([{ type: 'wave-start' }]);
    const state = engine.getState();
    expect(state.status).toBe('playing');
    expect(state.banner).toBe('WAVE 1');
    expect(state.shields).toBe(START_SHIELDS);
  });

  it('holds the enemies back until the banner is gone', () => {
    const engine = new PocketAceEngine(3, ONE_SPARK);
    engine.startGame();
    run(engine, BANNER_S - 0.1);
    expect(engine.getState().enemies).toHaveLength(0);
    run(engine, 0.2);
    expect(engine.getState().enemies).toHaveLength(1);
  });

  it('fires by itself along the nose of the ship', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    engine.setShip({ x: 0, y: 1.2, z: -0.4 }, { x: 1, y: 0, z: 0 });
    engine.step(DT);
    const [shot] = engine.getState().shots;
    expect(shot.vel.x).toBeGreaterThan(0);
    expect(shot.vel.z).toBeCloseTo(0);
  });

  it('keeps the roll of the wrist, and has none on a flat screen', () => {
    const engine = new PocketAceEngine();
    engine.setShip({ x: 0, y: 1.2, z: -0.4 }, { x: 0, y: 0, z: -1 }, { x: 2, y: 0, z: 0 });
    expect(engine.getState().ship.up).toEqual({ x: 1, y: 0, z: 0 });
    engine.setShip({ x: 0, y: 1.2, z: -0.4 }, { x: 0, y: 0, z: -1 });
    expect(engine.getState().ship.up).toBeUndefined();
  });

  it('wins the sector when the last wave is cleared', () => {
    const engine = new PocketAceEngine(7, ONE_SPARK);
    engine.startGame();
    const events = run(engine, 12, () => aimAtFirstEnemy(engine));
    expect(events.map((e) => e.type)).toContain('enemy-down');
    expect(engine.getState().status).toBe('victory');
    // No hit taken: the clean-wave bonus is paid.
    expect(engine.getState().score).toBeGreaterThanOrEqual(1050);
  });

  it('loses a shield when a bullet touches the core, then is safe for a while', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    const s = engine.getState();
    s.bullets.push({ id: 999, pos: { ...s.ship.pos }, vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false });
    s.bullets.push({ id: 998, pos: { ...s.ship.pos }, vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false });
    const events = engine.step(DT);
    expect(events.filter((e) => e.type === 'ship-hit')).toHaveLength(1);
    expect(engine.getState().shields).toBe(START_SHIELDS - 1);
    expect(engine.getState().invulnerableS).toBeGreaterThan(0);
  });

  it('scores a graze once for a bullet that passes close without touching the core', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    const s = engine.getState();
    const near = { ...s.ship.pos, x: s.ship.pos.x + 0.05 };
    s.bullets.push({ id: 999, pos: near, vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false });
    const events = run(engine, 0.5);
    expect(events.filter((e) => e.type === 'graze')).toHaveLength(1);
    expect(engine.getState().shields).toBe(START_SHIELDS);
  });

  it('ends the run when the last shield is gone', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    const types: string[] = [];
    for (let i = 0; i < START_SHIELDS; i++) {
      const s = engine.getState();
      s.invulnerableS = 0;
      s.bullets.push({ id: 900 + i, pos: { ...s.ship.pos }, vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false });
      types.push(...engine.step(DT).map((e) => e.type));
    }
    expect(types).toContain('gameover');
    expect(engine.getState().status).toBe('gameover');
  });

  it('only fires the overdrive with every charge, and the beam burns enemies', () => {
    const engine = new PocketAceEngine(5, ONE_BLOOM);
    engine.startGame();
    expect(engine.overdrive()).toEqual([]);
    run(engine, BANNER_S + 3);
    const s = engine.getState();
    s.charges = OVERDRIVE_CHARGES;
    // Keep the ship safe while testing the beam.
    s.invulnerableS = 99;
    aimAtFirstEnemy(engine);
    expect(engine.overdrive().map((e) => e.type)).toEqual(['overdrive']);
    expect(engine.getState().charges).toBe(0);
    const events = run(engine, 1, () => aimAtFirstEnemy(engine));
    expect(events.map((e) => e.type)).toContain('enemy-down');
  });

  it('lets shooting enemies fire bullets at the ship', () => {
    const engine = new PocketAceEngine(5, ONE_BLOOM);
    engine.startGame();
    engine.getState().invulnerableS = 99;
    run(engine, BANNER_S + 4);
    expect(engine.getState().bullets.length).toBeGreaterThan(0);
  });

  it('removes bullets before they reach the face', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    const s = engine.getState();
    s.bullets.push({ id: 999, pos: { x: 0, y: 1.6, z: -0.2 }, vel: { x: 0, y: 0, z: 0 }, radius: 0.03, ageS: 0, grazed: false });
    engine.step(DT);
    expect(engine.getState().bullets.find((b) => b.id === 999)).toBeUndefined();
  });

  it('keeps a charge waiting within reach, away from the face', () => {
    const engine = new PocketAceEngine(3, ONE_BLOOM);
    engine.startGame();
    const state = engine.getState();
    engine.setShip({ x: 2, y: 1, z: 0 }, { x: 1, y: 0, z: 0 });
    state.pickups.push({ id: 999, pos: { x: 0, y: 1.6, z: -0.8 }, ageS: 0 });
    run(engine, 5);
    const [charge] = engine.getState().pickups;
    expect(distance(charge.pos, state.head)).toBeCloseTo(PICKUP_STOP_R, 1);
  });

  it('lets a spark that missed fly on and leave the dome', () => {
    const engine = new PocketAceEngine(3, ONE_SPARK);
    engine.startGame();
    run(engine, BANNER_S + 0.1);
    const s = engine.getState();
    const spark = s.enemies[0];
    spark.ageS = 1;
    spark.pos = { x: s.ship.pos.x + 0.3, y: s.ship.pos.y, z: s.ship.pos.z - 0.3 };
    spark.vel = { x: 0, y: 0, z: 1.1 };
    run(engine, 6);
    expect(engine.getState().enemies).toHaveLength(0);
    expect(engine.getState().shields).toBe(START_SHIELDS);
  });
});
