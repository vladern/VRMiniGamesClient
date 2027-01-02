import { beforeEach, describe, expect, it } from 'vitest';
import { bossSpec, isBossType } from './ablast-bosses';
import { AblastEngine } from './ablast.engine';
import { ABLAST_WAVES } from './ablast-waves';
import type { AblastEnemy } from './ablast.types';
import { openArmor } from './engine/boss-armor';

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
    expect(state.health).toBe(8);
    expect(state.score).toBe(0);
  });

  it('startGame enters playing, spawns the first squad at once and never exceeds the field limit', () => {
    engine.startGame();
    const state = engine.getState();
    expect(state.status).toBe('playing');
    expect(state.wave).toBe(1);
    expect(state.maxWaves).toBe(9);
    expect(state.enemies.length).toBe(ABLAST_WAVES[0].squad);
    expect(state.waveEnemiesLeft).toBe(ABLAST_WAVES[0].roster.length);
    let most = 0;
    for (let i = 0; i < 100; i++) {
      state.health = 8;
      engine.step(0.05);
      most = Math.max(most, state.enemies.length);
    }
    expect(most).toBe(ABLAST_WAVES[0].field);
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

  const shotAtHead = (id: number) => ({
    id, fromPlayer: false, x: 0, y: 1.55, z: 0, vx: 0, vy: 0, vz: 0, radius: 0.2, color: '#ff4d6d', ttl: 1,
  });

  it('a burst hurts once thanks to the grace period, and the last hit is game over', () => {
    engine.startGame();
    const state = engine.getState();
    state.combo = 3;
    for (let i = 0; i < 5; i++) state.bullets.push(shotAtHead(1000 + i));
    expect(engine.step(0.016).filter((e) => e.type === 'player-hit')).toHaveLength(1);
    expect(state.combo).toBe(0);
    expect(state.hurtFlash).toBeGreaterThan(0);
    expect(state.health).toBe(7);
    expect(state.hitsTaken).toBe(1);
    for (let i = 0; i < 20; i++) engine.step(0.05);
    state.health = 1;
    state.bullets.push(shotAtHead(2000));
    expect(engine.step(0.016).some((e) => e.type === 'gameover')).toBe(true);
    expect(state.status).toBe('gameover');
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
    expect(state.health).toBe(8);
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

  it('restores shield after a cleared wave, capped at max', () => {
    engine.startGame();
    const state = engine.getState();
    state.health = 3;
    clearWave(engine);
    expect(state.health).toBe(3 + ABLAST_WAVES[0].shieldRestore);
    state.health = 8;
    clearWave(engine);
    expect(state.health).toBe(8);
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
      const wave = ABLAST_WAVES[0];
      for (let k = 0; k < wave.dropEvery; k++) {
        for (let i = 0; i < 100 && state.enemies.length === 0; i++) engine.step(0.05);
        expect(state.pickups).toHaveLength(0);
        const e = state.enemies[0];
        e.hp = 1;
        state.bullets.length = 0;
        engine.firePlayerShot({ x: e.x, y: e.y, z: e.z + 0.3 }, { x: 0, y: 0, z: -1 });
        engine.step(0.01);
      }
      expect(state.pickups).toHaveLength(1);
      const p = state.pickups[0];
      expect(p.weapon).toBe(wave.drops[0]);
      state.bullets.length = 0;
      state.enemies.length = 0;
      engine.firePlayerShot({ x: p.x, y: p.y, z: p.z + 0.4 }, { x: 0, y: 0, z: -1 });
      expect(engine.step(0.01)).toContainEqual({ type: 'pickup', weapon: 'spread' });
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
    /** Starts boss wave `wave` and waits until the boss is in its lane, with its nodes removed. */
    const toBoss = (wave: number, keepNodes = false) => {
      engine.startGame();
      for (let i = 1; i < wave; i++) clearWave(engine);
      const state = engine.getState();
      expect(state.wave).toBe(wave);
      const boss = () => state.enemies.find((e) => isBossType(e.type))!;
      for (let i = 0; i < 200 && (!boss() || boss().y < boss().baseY - 0.6); i++) engine.step(0.05);
      if (!keepNodes) {
        state.enemies = state.enemies.filter((e) => e.type !== 'node');
        engine.step(0.01);
      }
      state.health = 8;
      return { state, boss: boss() };
    };
    const shoot = (b: { x: number; y: number; z: number }) => {
      engine.firePlayerShot({ x: b.x, y: b.y, z: b.z + 1.3 }, { x: 0, y: 0, z: -1 });
      return engine.step(0.01);
    };
    const open = (b: AblastEnemy) => openArmor(b, []);
    /** Plays one attack `n` against a player that stays still; returns hits taken. */
    const attackHits = (wave: number, attack: string, move = 0) => {
      const { state, boss } = toBoss(wave, true);
      state.bullets.length = 0;
      const spec = bossSpec(boss.type)!;
      boss.bossPhase = spec.phases.findIndex((p) => p.some((a) => a.attack === attack));
      const cycle = spec.phases[boss.bossPhase];
      boss.attackIndex = cycle.findIndex((a) => a.attack === attack);
      boss.shootTimer = 0.01;
      const before = state.hitsTaken;
      let side = 0;
      for (let i = 0; i < 70; i++) {
        const fired = engine.step(0.04).some((e) => e.type === 'boss-attack');
        if (fired && move) {
          // Walk toward the gap in the wall: the side with no shot about 1.3 m away.
          const at = (s: number) => state.bullets.some((b) => {
            const t = (0 - b.z) / b.vz;
            return Math.abs(b.x + b.vx * t - s * 1.3) < 0.35;
          });
          side = at(1) ? -1 : 1;
        }
        if (side && Math.abs(state.playerX) < move) engine.movePlayer(side, 0, 0.04);
        boss.shootTimer = 5;
      }
      return state.hitsTaken - before;
    };

    it('announces every boss and they come in order', () => {
      expect(toBoss(3).boss.type).toBe('brute');
      engine = new AblastEngine();
      expect(toBoss(6).boss.type).toBe('warden');
      engine = new AblastEngine();
      expect(toBoss(9).boss.type).toBe('hive');
    });

    it('the Warden is shielded until its nodes die, then takes damage', () => {
      const { state, boss } = toBoss(6, true);
      expect(state.enemies.filter((e) => e.type === 'node')).toHaveLength(3);
      expect(shoot(boss).some((e) => e.type === 'boss-deflect')).toBe(true);
      expect(boss.hp).toBe(boss.maxHp);
      state.enemies = state.enemies.filter((e) => e.type !== 'node');
      engine.step(0.01);
      shoot(boss);
      expect(boss.hp).toBe(boss.maxHp - 1);
    });

    it('bosses change phase at their HP thresholds and the Warden raises its shield again', () => {
      const { state, boss } = toBoss(6);
      open(boss);
      boss.hp = Math.floor(boss.maxHp * 0.66) + 1;
      expect(shoot(boss).some((e) => e.type === 'boss-phase')).toBe(true);
      expect(boss.bossPhase).toBe(1);
      expect(state.enemies.filter((e) => e.type === 'node')).toHaveLength(4);
    });

    it('bursts punish standing still', () => {
      expect(attackHits(3, 'burst')).toBeGreaterThan(0);
    });

    it('rings spare a player holding still', () => {
      expect(attackHits(9, 'ring')).toBe(0);
    });

    it('walls hit a player who stays, and the gap is reachable', () => {
      expect(attackHits(6, 'wall')).toBeGreaterThan(0);
      engine = new AblastEngine();
      expect(attackHits(6, 'wall', 1.3)).toBe(0);
    });

    it('the Hive Mother summons, but never more than seven minions', () => {
      const { state, boss } = toBoss(9);
      let most = 0;
      for (let i = 0; i < 600; i++) {
        state.health = 8;
        boss.hp = boss.maxHp;
        engine.step(0.05);
        most = Math.max(most, state.enemies.filter((e) => e.orbitOf === boss.id).length);
      }
      expect(most).toBeGreaterThan(4);
      expect(most).toBeLessThanOrEqual(7);
    });

    it('killing a mid boss clears the field and jumps to the next sector', () => {
      const { state, boss } = toBoss(3);
      open(boss);
      boss.hp = 1;
      expect(shoot(boss).some((e) => e.type === 'boss-kill')).toBe(true);
      expect(state.enemies).toHaveLength(0);
      expect(state.bullets).toHaveLength(0);
      const events = [];
      for (let i = 0; i < 5; i++) events.push(...engine.step(0.05));
      expect(state.sector).toBe(1);
      expect(state.wave).toBe(4);
    });

    it('the last boss dies in a finale before the victory screen', () => {
      const { state, boss } = toBoss(9);
      open(boss);
      boss.hp = 1;
      expect(shoot(boss).some((e) => e.type === 'finale')).toBe(true);
      expect(state.status).toBe('playing');
      let t = 0;
      let won = false;
      while (!won && t < 10) {
        won = engine.step(0.05).some((e) => e.type === 'victory');
        t += 0.05;
      }
      expect(state.status).toBe('victory');
      expect(t).toBeGreaterThan(3);
      // Fireworks keep going on the victory screen.
      for (let i = 0; i < 40; i++) engine.step(0.05);
      expect(state.explosions.length).toBeGreaterThan(0);
    });
  });

  it('divers fly at the head and hurt, or can be shot down first', () => {
    engine.startGame();
    const state = engine.getState();
    state.enemies.length = 1;
    const d = state.enemies[0];
    d.type = 'diver';
    d.y = d.baseY;
    d.shootTimer = 0.01;
    expect(engine.step(0.02).some((e) => e.type === 'dive')).toBe(true);
    let hit = false;
    for (let i = 0; i < 80 && !hit; i++) hit = engine.step(0.04).some((e) => e.type === 'player-hit');
    expect(hit).toBe(true);
    expect(state.enemies).not.toContain(d);
  });
});
