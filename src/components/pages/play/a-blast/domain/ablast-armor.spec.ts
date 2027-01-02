import { beforeEach, describe, expect, it } from 'vitest';
import { bossSpec, isBossType } from './ablast-bosses';
import { AblastEngine } from './ablast.engine';
import type { AblastEnemy, AblastEvent, AblastState, Vec3 } from './ablast.types';

const DT = 0.02;

describe('the armor of the bosses', () => {
  let engine: AblastEngine;
  let state: AblastState;

  const boss = (): AblastEnemy => state.enemies.find(({ type }) => isBossType(type))!;
  const start = (wave: number): void => {
    engine = new AblastEngine();
    engine.startGame(wave);
    state = engine.getState();
    for (let i = 0; i < 400 && boss().y < boss().baseY - 0.6; i++) engine.step(DT);
  };
  const shoot = ({ x, y, z }: Vec3): AblastEvent[] => {
    engine.firePlayerShot({ x, y, z: z + 1.3 }, { x: 0, y: 0, z: -1 });
    return engine.step(0.01);
  };
  /** Steps until the event comes, without letting the player die, and returns all of them. */
  const until = (type: AblastEvent['type'], each: () => void = () => undefined, seconds = 40): AblastEvent[] => {
    const events: AblastEvent[] = [];
    for (let t = 0; t < seconds && !events.some((event) => event.type === type); t += DT) {
      state.health = 8;
      each();
      events.push(...engine.step(DT));
    }
    expect(events.map((event) => event.type)).toContain(type);
    return events;
  };
  const clearBrood = (): void => {
    state.enemies = state.enemies.filter(({ type }) => isBossType(type));
  };

  beforeEach(() => start(3));

  it('deflects everything until the whole cycle of attacks is over', () => {
    expect(shoot(boss()).map(({ type }) => type)).toContain('boss-deflect');
    const attacks = until('boss-open').filter(({ type }) => type === 'boss-attack');
    expect(attacks).toHaveLength(bossSpec('brute')!.phases[0].length - 1);
    shoot(boss());
    expect(boss().hp).toBe(boss().maxHp - 1);
  });

  it('closes again after a few seconds, or sooner when it has lost its share of life', () => {
    until('boss-open');
    until('boss-close', undefined, bossSpec('brute')!.openS + 0.1);
    until('boss-open');
    let shots = 0;
    while (!boss().invulnerable && ++shots < 60) shoot(boss());
    expect(shots).toBeLessThan(60);
    expect(boss().hp).toBeGreaterThan(boss().maxHp * 0.7);
  });

  it('the nodes of the Warden come back every time it closes', () => {
    start(6);
    until('boss-open', clearBrood);
    until('boss-close');
    expect(state.enemies.filter(({ type }) => type === 'node')).toHaveLength(3);
  });

  it('the Hive Mother waits for the last of her spiders', () => {
    start(9);
    const guard = { ...boss(), id: 9001, type: 'hopper' as const, orbitOf: boss().id, shootTimer: 99, x: 9, baseX: 9, z: -3, hp: 1 };
    state.enemies.push(guard);
    for (let t = 0; t < 30; t += DT) {
      state.health = 8;
      guard.shootTimer = 99;
      expect(engine.step(DT).some(({ type }) => type === 'boss-open')).toBe(false);
    }
    until('boss-open', clearBrood);
  });

  it('its shots cannot be shot down', () => {
    until('enemy-shoot');
    const shot = state.bullets.find(({ fromPlayer }) => !fromPlayer)!;
    engine.firePlayerShot({ x: shot.x, y: shot.y, z: shot.z + 0.5 }, { x: 0, y: 0, z: -1 });
    expect(engine.step(0.01).some(({ type }) => type === 'bullet-intercept')).toBe(false);
    expect(state.bullets).toContain(shot);
  });
});
