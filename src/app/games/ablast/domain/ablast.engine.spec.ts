import { beforeEach, describe, expect, it } from 'vitest';
import { AblastEngine } from './ablast.engine';
import { ABLAST_WAVES } from './ablast-waves';

/** Kills every enemy (alive and queued) of the current wave by stepping until the wave changes. */
function clearWave(engine: AblastEngine): ReturnType<AblastEngine['step']> {
  const state = engine.getState();
  const startWave = state.wave;
  const events: ReturnType<AblastEngine['step']> = [];
  for (let i = 0; i < 2000 && state.wave === startWave && state.status === 'playing'; i++) {
    state.enemies.length = 0;
    state.bullets.length = 0;
    events.push(...engine.step(0.05));
  }
  return events;
}

describe('AblastEngine', () => {
  let engine: AblastEngine;

  beforeEach(() => {
    engine = new AblastEngine();
  });

  it('starts in menu with full health and zero score', () => {
    const state = engine.getState();
    expect(state.status).toBe('menu');
    expect(state.health).toBe(5);
    expect(state.score).toBe(0);
  });

  it('startGame enters playing, spawns the first enemy at once and trickles the rest', () => {
    engine.startGame();
    const state = engine.getState();
    expect(state.status).toBe('playing');
    expect(state.wave).toBe(1);
    expect(state.maxWaves).toBe(10);
    expect(state.enemies.length).toBe(1);
    expect(state.waveEnemiesLeft).toBe(ABLAST_WAVES[0].roster.length);
    for (let i = 0; i < 100; i++) engine.step(0.05);
    // Never more than the wave's field limit alive at once.
    expect(state.enemies.length).toBe(ABLAST_WAVES[0].field);
  });

  it('movePlayer moves player and clamps inside arenaRadius', () => {
    const bounded = new AblastEngine({ arenaRadius: 2.5 });
    bounded.startGame();
    for (let i = 0; i < 40; i++) {
      bounded.movePlayer(1, 1, 0.05);
    }
    const state = bounded.getState();
    expect(state.playerX).toBeGreaterThan(0);
    expect(Math.hypot(state.playerX, state.playerZ)).toBeLessThanOrEqual(2.5001);
  });

  it('firePlayerShot spawns normalized bolt and increments shotsFired', () => {
    engine.startGame();
    const events = engine.firePlayerShot({ x: 0, y: 1.55, z: 0 }, { x: 0, y: 0, z: -3 });
    expect(events).toEqual([{ type: 'shoot', weapon: 'pulse' }]);
    const state = engine.getState();
    expect(state.shotsFired).toBe(1);
    expect(state.bullets).toHaveLength(1);
    expect(state.bullets[0].vz).toBeCloseTo(-32, 3);
  });

  it('player bolt hits enemy, kills at 0 HP, increments score/combo/enemiesKilled, spawns explosion', () => {
    engine.startGame();
    const state = engine.getState();
    const enemy = state.enemies[0];
    engine.firePlayerShot({ x: enemy.x, y: enemy.y, z: enemy.z + 0.3 }, { x: 0, y: 0, z: -1 });
    const events = engine.step(0.02);
    expect(events.some((e) => e.type === 'enemy-kill')).toBe(true);
    expect(state.shotsHit).toBe(1);
    expect(state.enemiesKilled).toBe(1);
    expect(state.combo).toBe(1);
    expect(state.score).toBe(100);
    expect(state.explosions).toHaveLength(1);
  });

  it('player bolt intercepts enemy bullet, destroys both, and emits bullet-intercept', () => {
    engine.startGame();
    const state = engine.getState();
    state.bullets.push({
      id: 999,
      fromPlayer: false,
      x: 0,
      y: 1.55,
      z: -3,
      vx: 0,
      vy: 0,
      vz: 5,
      radius: 0.2,
      color: '#ff4d6d',
      ttl: 2,
    });
    engine.firePlayerShot({ x: 0, y: 1.55, z: -2.6 }, { x: 0, y: 0, z: -1 });
    const events = engine.step(0.016);
    expect(events.some((e) => e.type === 'bullet-intercept')).toBe(true);
    expect(state.bullets).toHaveLength(0);
    expect(state.score).toBe(25);
  });

  it('enemy bullet hitting player reduces health, resets combo, sets hurtFlash, and triggers gameover at 0', () => {
    engine.startGame();
    const state = engine.getState();
    state.combo = 3;
    for (let i = 0; i < 5; i++) {
      state.bullets.push({
        id: 1000 + i,
        fromPlayer: false,
        x: 0,
        y: 1.55,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        radius: 0.2,
        color: '#ff4d6d',
        ttl: 1,
      });
    }
    const events = engine.step(0.016);
    expect(state.combo).toBe(0);
    expect(state.hurtFlash).toBeGreaterThan(0);
    expect(state.health).toBe(0);
    expect(state.status).toBe('gameover');
    expect(events.some((e) => e.type === 'gameover')).toBe(true);
  });

  it('clearing all enemies advances waves and transitions to victory after maxWaves', () => {
    const shortGame = new AblastEngine({ maxWaves: 2 });
    shortGame.startGame();
    const state = shortGame.getState();

    const waveEvents = clearWave(shortGame);
    expect(waveEvents.some((e) => e.type === 'wave-clear')).toBe(true);
    expect(state.wave).toBe(2);
    // Breather: nothing spawns right away, then the next wave trickles in.
    expect(state.enemies.length).toBe(0);
    for (let i = 0; i < 60; i++) shortGame.step(0.05);
    expect(state.enemies.length).toBeGreaterThan(0);

    const winEvents = clearWave(shortGame);
    expect(winEvents.some((e) => e.type === 'victory')).toBe(true);
    expect(state.status).toBe('victory');
  });

  it('uses setHeadPosition for VR physical dodging and suppresses shots while enemies rise from pit', () => {
    engine.startGame();
    const state = engine.getState();
    const enemy = state.enemies[0];
    enemy.shootTimer = 0.01;
    // Still below lane (y = -2.5 << baseY - 0.6): should not fire yet
    const earlyEvents = engine.step(0.02);
    expect(earlyEvents.some((e) => e.type === 'enemy-shoot')).toBe(false);

    // Once at lane height, enemy fires toward real VR head position
    enemy.y = enemy.baseY;
    engine.setHeadPosition({ x: 1.4, y: 1.3, z: -0.5 });
    const fireEvents = engine.step(0.02);
    expect(fireEvents.some((e) => e.type === 'enemy-shoot')).toBe(true);

    // Enemy bullet at default rig (0, 1.55, 0) misses because VR head dodged to x = 1.4
    state.bullets.push({
      id: 2000,
      fromPlayer: false,
      x: 0,
      y: 1.55,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.2,
      color: '#ff4d6d',
      ttl: 1,
    });
    engine.step(0.016);
    expect(state.health).toBe(5);
  });

  it('reports where the shot that hit the player came from', () => {
    const engine = new AblastEngine();
    engine.startGame();
    const state = engine.getState();
    state.enemies.length = 0;
    state.bullets.push({
      id: 3000,
      fromPlayer: false,
      x: 0.2,
      y: 1.55,
      z: 0,
      vx: 8,
      vy: 0,
      vz: 0,
      radius: 0.2,
      color: '#ff4d6d',
      ttl: 1,
    });
    const hit = engine.step(0.016).find((e) => e.type === 'player-hit');
    expect(hit?.from).toBeDefined();
    // The shot travels +X, so it came from the player's -X side.
    expect(hit!.from!.x).toBeLessThan(0);
  });

  it('restores one shield segment after a cleared wave, capped at max', () => {
    engine.startGame();
    const state = engine.getState();
    state.health = 3;
    clearWave(engine);
    expect(state.health).toBe(4);
    state.health = 5;
    clearWave(engine);
    expect(state.health).toBe(5);
  });

  it('caps enemy fire with the wave budget and keeps waiting enemies charging', () => {
    engine.startGame();
    const state = engine.getState();
    for (let i = 0; i < 100; i++) engine.step(0.05);
    state.bullets.length = 0;
    for (const e of state.enemies) {
      e.y = e.baseY;
      e.shootTimer = 0.01;
    }
    const events = engine.step(0.02);
    const shots = events.filter((e) => e.type === 'enemy-shoot').length;
    expect(shots).toBe(ABLAST_WAVES[0].maxShots);
    const waiting = state.enemies.filter((e) => e.shootTimer > 0.3 && e.shootTimer <= 0.4);
    expect(waiting.length).toBe(state.enemies.length - shots);
    expect(waiting.every((e) => e.isCharging)).toBe(true);
  });

  it('ramps enemy shot speed gently across waves', () => {
    engine.startGame();
    const state = engine.getState();
    const speedOf = () => {
      state.bullets.length = 0;
      const e = state.enemies[0];
      e.y = e.baseY;
      e.shootTimer = 0.001;
      engine.step(0.002);
      const b = state.bullets.find((x) => !x.fromPlayer)!;
      return Math.hypot(b.vx, b.vy, b.vz);
    };
    const w1 = speedOf();
    clearWave(engine);
    for (let i = 0; i < 80; i++) engine.step(0.05);
    const w2 = speedOf();
    expect(w2).toBeGreaterThan(w1);
    expect(w2 / w1).toBeLessThan(1.2);
  });

  describe('weapons', () => {
    const scout = (id: number, z: number) => ({
      id, type: 'scout' as const, x: 0, y: 1.55, z, vx: 0, vy: 0, hp: 1, maxHp: 1, radius: 0.58, points: 100,
      color: '#fff', shootTimer: 99, shootInterval: 99, isCharging: false, hitFlash: 0, phase: 0, baseX: 0, baseY: 1.55,
    });

    it('spread fires a 3-bolt fan per trigger pull and uses its own cooldown', () => {
      engine.startGame();
      engine.equipWeapon('spread');
      const events = engine.firePlayerShot({ x: 0, y: 1.55, z: 0 }, { x: 0, y: 0, z: -1 });
      expect(events).toEqual([{ type: 'shoot', weapon: 'spread' }]);
      const state = engine.getState();
      expect(state.bullets.filter((b) => b.fromPlayer)).toHaveLength(3);
      expect(engine.fireCooldown()).toBeCloseTo(0.3);
    });

    it('rail pierces through two enemies in a line and deals heavy damage', () => {
      engine.startGame();
      const state = engine.getState();
      state.enemies.length = 0;
      state.enemies.push(scout(500, -3), scout(501, -6));
      engine.equipWeapon('rail');
      engine.firePlayerShot({ x: 0, y: 1.55, z: -1 }, { x: 0, y: 0, z: -1 });
      for (let i = 0; i < 10; i++) engine.step(0.01);
      expect(state.enemiesKilled).toBe(2);
    });

    it('rail cuts through enemy shots and keeps flying', () => {
      engine.startGame();
      const state = engine.getState();
      state.enemies.length = 0;
      state.bullets.push({ id: 900, fromPlayer: false, x: 0, y: 1.55, z: -2.5, vx: 0, vy: 0, vz: 0, radius: 0.2, color: '#f00', ttl: 2 });
      engine.equipWeapon('rail');
      engine.firePlayerShot({ x: 0, y: 1.55, z: -2.2 }, { x: 0, y: 0, z: -1 });
      const events = engine.step(0.005);
      expect(events.some((e) => e.type === 'bullet-intercept')).toBe(true);
      expect(state.bullets.filter((b) => b.fromPlayer)).toHaveLength(1);
    });

    it('drops a weapon core on the wave drop kill, and shooting it equips the weapon', () => {
      engine.startGame();
      const state = engine.getState();
      clearWave(engine); // wave 2 drops SPREAD every 3rd kill
      for (let i = 0; i < 80; i++) engine.step(0.05);
      for (let k = 0; k < 3; k++) {
        const e = state.enemies[0];
        e.hp = 1;
        engine.firePlayerShot({ x: e.x, y: e.y, z: e.z + 0.3 }, { x: 0, y: 0, z: -1 });
        engine.step(0.01);
        if (k < 2) expect(state.pickups).toHaveLength(0);
        for (let i = 0; i < 30; i++) engine.step(0.05);
      }
      expect(state.pickups).toHaveLength(1);
      const p = state.pickups[0];
      expect(p.weapon).toBe('spread');
      engine.firePlayerShot({ x: p.x, y: p.y, z: p.z + 0.4 }, { x: 0, y: 0, z: -1 });
      const events = engine.step(0.01);
      expect(events).toContainEqual({ type: 'pickup', weapon: 'spread' });
      expect(state.weapon).toBe('spread');
      expect(state.weaponTimer).toBeGreaterThan(11);
    });

    it('weapon cores drift toward the player and expire', () => {
      engine.startGame();
      const state = engine.getState();
      state.pickups.push({ id: 77, weapon: 'rapid', x: 0, y: 2, z: -9, radius: 0.45, ttl: 8 });
      engine.step(0.05);
      expect(state.pickups[0].z).toBeGreaterThan(-9);
      for (let i = 0; i < 200; i++) engine.step(0.05);
      expect(state.pickups).toHaveLength(0);
    });

    it('a picked-up weapon expires back to pulse', () => {
      engine.startGame();
      engine.equipWeapon('rapid');
      const state = engine.getState();
      let expired = false;
      for (let i = 0; i < 260; i++) {
        state.health = 5;
        state.bullets = state.bullets.filter((b) => b.fromPlayer);
        if (engine.step(0.05).some((e) => e.type === 'weapon-expire')) expired = true;
      }
      expect(expired).toBe(true);
      expect(state.weapon).toBe('pulse');
    });
  });

  it('fast bolts do not tunnel through enemies on slow frames', () => {
    engine.startGame();
    const state = engine.getState();
    const e = state.enemies[0];
    engine.equipWeapon('rail');
    // A 0.05 s frame moves a rail bolt 3 m, far past the enemy.
    engine.firePlayerShot({ x: e.x, y: e.y, z: e.z + 1.5 }, { x: 0, y: 0, z: -1 });
    expect(engine.step(0.05).some((ev) => ev.type === 'enemy-kill')).toBe(true);
  });

  describe('bosses', () => {
    const toWave = (e: AblastEngine, wave: number) => {
      e.startGame();
      for (let i = 1; i < wave; i++) clearWave(e);
      expect(e.getState().wave).toBe(wave);
    };
    const toBossWave = (e: AblastEngine) => {
      toWave(e, 5);
      for (let i = 0; i < 80; i++) e.step(0.05);
    };

    it('the Warden is shielded until its three nodes die, then takes damage', () => {
      toBossWave(engine);
      const state = engine.getState();
      const warden = state.enemies.find((e) => e.type === 'warden')!;
      expect(state.enemies.filter((e) => e.type === 'node')).toHaveLength(3);
      engine.firePlayerShot({ x: warden.x, y: warden.y, z: warden.z + 1.3 }, { x: 0, y: 0, z: -1 });
      expect(engine.step(0.01).some((e) => e.type === 'boss-deflect')).toBe(true);
      expect(warden.hp).toBe(warden.maxHp);
      state.enemies = state.enemies.filter((e) => e.type !== 'node');
      engine.step(0.01);
      engine.firePlayerShot({ x: warden.x, y: warden.y, z: warden.z + 1.3 }, { x: 0, y: 0, z: -1 });
      engine.step(0.01);
      expect(warden.hp).toBe(warden.maxHp - 1);
    });

    it('the Warden enrages at half HP, respawns nodes and dies with a boss-kill', () => {
      toBossWave(engine);
      const state = engine.getState();
      const warden = state.enemies.find((e) => e.type === 'warden')!;
      state.enemies = state.enemies.filter((e) => e.type !== 'node');
      engine.step(0.01);
      warden.hp = 13;
      engine.firePlayerShot({ x: warden.x, y: warden.y, z: warden.z + 1.3 }, { x: 0, y: 0, z: -1 });
      expect(engine.step(0.01).some((e) => e.type === 'boss-phase')).toBe(true);
      expect(state.enemies.filter((e) => e.type === 'node')).toHaveLength(3);
      state.enemies = state.enemies.filter((e) => e.type !== 'node');
      engine.step(0.01);
      warden.hp = 1;
      engine.firePlayerShot({ x: warden.x, y: warden.y, z: warden.z + 1.3 }, { x: 0, y: 0, z: -1 });
      expect(engine.step(0.01).some((e) => e.type === 'boss-kill')).toBe(true);
    });

    it('the Warden fan hits a player who neither moves nor shoots', () => {
      toBossWave(engine);
      const state = engine.getState();
      let fans = 0;
      let hits = 0;
      for (let i = 0; i < 400; i++) {
        state.health = 5;
        state.enemies = state.enemies.filter((e) => e.type !== 'scout');
        for (const ev of engine.step(0.05)) {
          if (ev.type === 'enemy-shoot') fans++;
          if (ev.type === 'player-hit') hits++;
        }
      }
      expect(fans).toBeGreaterThanOrEqual(5);
      expect(hits).toBeGreaterThanOrEqual(fans - 1);
    });

    it('the Hive Mother summons scouts and fires rings that miss a player holding still', () => {
      const e2 = new AblastEngine();
      toWave(e2, 10);
      const state = e2.getState();
      let hits = 0;
      let rings = 0;
      let closest = Infinity;
      for (let i = 0; i < 200; i++) {
        state.health = 5;
        // Remove aimed shots so only ring shots remain.
        state.bullets = state.bullets.filter((b) => b.pattern);
        for (const b of state.bullets) closest = Math.min(closest, Math.hypot(b.x, b.y - 1.55, b.z));
        for (const ev of e2.step(0.05)) {
          if (ev.type === 'player-hit') hits++;
          if (ev.type === 'enemy-shoot' && ev.enemyType === 'hive') rings++;
        }
      }
      expect(state.enemies.some((e) => e.type === 'scout' && e.orbitOf !== undefined)).toBe(true);
      expect(rings).toBeGreaterThan(0);
      expect(hits).toBe(0);
      // The rings really reach the player and pass close enough to punish a careless sidestep.
      expect(closest).toBeLessThan(2.2);
    });
  });
});
