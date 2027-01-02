import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_DEFLECTOR_CHARGES } from './ablast-deflector';
import { ENEMY_CFG } from './ablast.constants';
import { AblastEngine } from './ablast.engine';
import type { AblastBullet, AblastEnemy, AblastEnemyType, AblastEvent, AblastState } from './ablast.types';

describe('the deflector', () => {
  let engine: AblastEngine;
  let state: AblastState;
  let nextId = 5000;

  beforeEach(() => {
    engine = new AblastEngine();
    engine.startGame();
    state = engine.getState();
    // A harmless enemy keeps the wave alive.
    state.enemies.length = 0;
    addEnemy('scout', { x: 8, baseX: 8, z: -9 });
  });

  function addEnemy(type: AblastEnemyType, over: Partial<AblastEnemy> = {}): AblastEnemy {
    const { hp, points, interval, radius, color } = ENEMY_CFG[type];
    const enemy: AblastEnemy = {
      id: nextId++, type, x: 0, y: 1.55, z: -8, vx: 0, vy: 0, hp, maxHp: hp, radius, points, color,
      shootTimer: 99, shootInterval: interval, isCharging: false, hitFlash: 0, phase: 0, baseX: 0, baseY: 1.55, ...over,
    };
    state.enemies.push(enemy);
    return enemy;
  }

  function addShot(over: Partial<AblastBullet> = {}): AblastBullet {
    const shot: AblastBullet = {
      id: nextId++, fromPlayer: false, x: 0, y: 1.55, z: -3, vx: 0, vy: 0, vz: 6, radius: 0.2, color: '#f00', ttl: 3, ...over,
    };
    state.bullets.push(shot);
    return shot;
  }

  const raise = (): void =>
    engine.setDeflector({ center: { x: 0, y: 1.5, z: -0.8 }, normal: { x: 0, y: 0, z: -1 }, radius: 0.42 });
  const run = (seconds: number, dt = 0.02): AblastEvent[] => {
    const events: AblastEvent[] = [];
    for (let t = 0; t < seconds; t += dt) events.push(...engine.step(dt));
    return events;
  };
  const count = (events: AblastEvent[], type: AblastEvent['type']): number => events.filter((event) => event.type === type).length;

  it('sends a shot back to the enemy in front, also one of a boss', () => {
    const target = addEnemy('heavy');
    raise();
    addShot({ solid: true });
    const events = run(1);
    expect(count(events, 'deflect')).toBe(1);
    expect(state.hitsTaken).toBe(0);
    expect(target.hp).toBe(target.maxHp - 2);
  });

  it('a returned shot bounces off a closed boss and hurts an open one', () => {
    const boss = addEnemy('brute', { invulnerable: true });
    raise();
    addShot({ solid: true });
    expect(count(run(1), 'boss-deflect')).toBe(1);
    expect(boss.hp).toBe(boss.maxHp);
    Object.assign(boss, { openFor: 9, closeAt: 0 });
    addShot({ solid: true });
    run(1);
    expect(boss.hp).toBe(boss.maxHp - 2);
  });

  it('does not stop shots that come from behind', () => {
    raise();
    addShot({ z: 3, vz: -6 });
    expect(count(run(1), 'player-hit')).toBe(1);
  });

  it('runs out after seven shots and must be lowered to work again', () => {
    raise();
    const events: AblastEvent[] = [];
    // One at a time: a returned shot would shoot down the ones behind it.
    for (let i = 0; i < MAX_DEFLECTOR_CHARGES; i++) {
      addShot({ z: -1.8 });
      events.push(...run(0.2));
    }
    expect(count(events, 'deflect')).toBe(7);
    expect(count(events, 'deflector-break')).toBe(1);
    run(3);
    expect(state.deflectorUp).toBe(false);
    engine.setDeflector(null);
    run(0.1);
    raise();
    run(0.1);
    expect(state.deflectorUp).toBe(true);
  });

  it('refills only while lowered', () => {
    state.deflectorEnergy = 0.5;
    raise();
    run(1);
    expect(state.deflectorEnergy).toBe(0.5);
    engine.setDeflector(null);
    run(1);
    expect(state.deflectorEnergy).toBeCloseTo(0.7, 1);
  });

  it.each(['diver', 'hopper', 'bomb', 'web'] as const)('destroys a %s that flies into it', (type) => {
    const enemy = addEnemy(type, { z: -3, dive: { x: 0, y: 0, z: 4 } });
    raise();
    const events = run(1);
    expect(count(events, 'deflect')).toBe(1);
    expect(state.enemies).not.toContain(enemy);
    expect(state.hitsTaken).toBe(0);
    expect(state.webbed.desktop).toBe(0);
  });

  it('two bombs that go off together only cost one block', () => {
    const dive = { x: 0, y: 0, z: 4 };
    addEnemy('bomb', { z: -3, dive: { ...dive } });
    addEnemy('bomb', { z: -3.1, x: 0.2, dive: { ...dive } });
    raise();
    const events = run(1);
    expect(count(events, 'bomb-blast')).toBe(2);
    expect(count(events, 'deflect')).toBe(1);
  });

  it('stops the spit that would glue a gun', () => {
    raise();
    addShot({ web: true, pattern: true });
    expect(count(run(1), 'gun-webbed')).toBe(0);
  });
});
