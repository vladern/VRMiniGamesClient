import { beforeEach, describe, expect, it } from 'vitest';
import { bossSpec } from './ablast-bosses';
import type { AblastBossAttack } from './ablast-bosses.types';
import { AblastEngine } from './ablast.engine';
import type { AblastEnemy, AblastEvent, AblastState, Vec3 } from './ablast.types';

const DT = 0.04;

describe('the young of the Hive Mother', () => {
  let engine: AblastEngine;
  let state: AblastState;
  let mother: AblastEnemy;

  const run = (seconds: number, each: () => void = () => undefined): AblastEvent[] => {
    const events: AblastEvent[] = [];
    for (let t = 0; t < seconds; t += DT) {
      mother.shootTimer = 9;
      each();
      events.push(...engine.step(DT));
    }
    return events;
  };
  /** Makes the mother start with this attack, and nothing else after it. */
  const order = (attack: AblastBossAttack): AblastEvent[] => {
    const { phases } = bossSpec('hive')!;
    mother.bossPhase = phases.findIndex((cycle) => cycle.some((step) => step.attack === attack));
    mother.attackIndex = phases[mother.bossPhase].findIndex((step) => step.attack === attack);
    mother.shootTimer = 0;
    return engine.step(0.01);
  };
  const ofType = (type: AblastEnemy['type']): AblastEnemy[] => state.enemies.filter((enemy) => enemy.type === type);
  /** One bolt that starts right in front of the target. */
  const shoot = ({ x, y, z }: Vec3): AblastEvent[] => {
    engine.firePlayerShot({ x, y, z: z + 1 }, { x: 0, y: 0, z: -1 });
    return engine.step(0.03);
  };

  beforeEach(() => {
    engine = new AblastEngine();
    engine.startGame();
    state = engine.getState();
    for (let i = 0; i < 4000 && state.wave < 9; i++) {
      state.enemies.length = 0;
      state.bullets.length = 0;
      engine.step(0.05);
    }
    for (let i = 0; i < 200 && !(state.enemies[0]?.y > 2.2); i++) engine.step(0.05);
    mother = state.enemies[0];
    state.health = 8;
    expect(mother.type).toBe('hive');
  });

  it('hoppers come down in threes, wait and leap at the head', () => {
    order('hoppers');
    expect(ofType('hopper')).toHaveLength(3);
    expect(run(1).some(({ type }) => type === 'dive')).toBe(false);
    const events = run(4);
    expect(events.filter(({ type }) => type === 'dive')).toHaveLength(3);
    expect(state.hitsTaken).toBeGreaterThan(0);
    expect(ofType('hopper')).toHaveLength(0);
  });

  it('a hopper misses a player who steps aside', () => {
    order('hoppers');
    state.enemies.splice(2);
    run(5, () => {
      if (ofType('hopper')[0]?.dive && state.playerX < 1.4) engine.movePlayer(1, 0, DT);
    });
    expect(state.hitsTaken).toBe(0);
    expect(ofType('hopper')).toHaveLength(0);
  });

  describe('weavers', () => {
    it('hurt once with the thread between them', () => {
      order('weavers');
      run(7);
      expect(state.hitsTaken).toBe(1);
      expect(ofType('weaver')).toHaveLength(0);
    });

    it('pass over a player who ducks', () => {
      engine.setHeadPosition({ x: 0, y: 1.6, z: 0 });
      order('weavers');
      run(7, () => {
        if (ofType('weaver')[0]?.dive) engine.setHeadPosition({ x: 0, y: 1.1, z: 0 });
      });
      expect(state.hitsTaken).toBe(0);
      expect(ofType('weaver')).toHaveLength(0);
    });

    it('lose the thread with either of them, and the other one leaps', () => {
      order('weavers');
      run(2.2);
      const [first, second] = ofType('weaver');
      expect(first.dive).toBeDefined();
      shoot(first);
      shoot(first);
      expect(ofType('weaver')).toEqual([second]);
      expect(run(0.1).some(({ type }) => type === 'dive')).toBe(true);
      expect(second.linkTo).toBeUndefined();
    });
  });

  describe('bombs', () => {
    it('take life from their mother and the spiders around when shot near her', () => {
      order('bombs');
      run(1);
      const [bomb] = ofType('bomb');
      const near = { ...bomb, id: 9001, type: 'hopper' as const, hp: 1, x: bomb.x + 1, baseX: bomb.x + 1, orbitOf: undefined };
      state.enemies.push(near);
      const before = mother.hp;
      expect(shoot(bomb).some(({ type }) => type === 'bomb-blast')).toBe(true);
      expect(mother.hp).toBe(before - 12);
      expect(state.enemies).toEqual([mother]);
    });

    it('set each other off', () => {
      order('bombs');
      run(1);
      const [bomb] = ofType('bomb');
      state.enemies.push({ ...bomb, id: 9001, x: bomb.x + 0.5 });
      expect(shoot(bomb).filter(({ type }) => type === 'bomb-blast')).toHaveLength(2);
    });

    it('can finish the game', () => {
      order('bombs');
      run(1);
      mother.hp = 5;
      expect(shoot(ofType('bomb')[0]).filter(({ type }) => type === 'finale')).toHaveLength(1);
      expect(state.enemies).toHaveLength(0);
    });

    it('run after the player and burst on reaching the head', () => {
      order('bombs');
      const events = run(9, () => engine.movePlayer(1, 0, DT));
      expect(events.filter(({ type }) => type === 'bomb-blast')).toHaveLength(1);
      expect(state.hitsTaken).toBe(1);
    });
  });

  it('a nurse heals her mother until she runs out and leaps, and only one at a time', () => {
    order('nurses');
    mother.hp = 40;
    run(3);
    const healed = mother.hp;
    expect(healed).toBeGreaterThan(42);
    order('nurses');
    expect(ofType('nurse')).toHaveLength(1);
    expect(run(8).some(({ type }) => type === 'dive')).toBe(true);
    expect(mother.hp).toBeLessThan(50);
    expect(ofType('nurse')).toHaveLength(0);
  });

  it('a nurse never takes her mother back to an earlier phase', () => {
    order('nurses');
    mother.hp = mother.maxHp * 0.33 - 1;
    run(5);
    expect(mother.hp).toBeCloseTo(mother.maxHp * 0.33);
  });

  describe('webs', () => {
    it('a spitter glues the gun of a flat screen for a moment, without hurting', () => {
      order('spitters');
      expect(run(5.5).some(({ type }) => type === 'gun-webbed')).toBe(true);
      expect(state.hitsTaken).toBe(0);
      state.webbed.desktop = 1;
      expect(engine.firePlayerShot({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 })).toEqual([]);
      state.enemies.splice(1);
      state.bullets.length = 0;
      expect(run(1.1).filter(({ type }) => type === 'gun-freed')).toHaveLength(1);
      expect(engine.firePlayerShot({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 })).not.toEqual([]);
    });

    it('a spitter runs out of webs and leaps', () => {
      order('spitters');
      const events = run(16);
      expect(events.filter(({ type, enemyType }) => type === 'enemy-shoot' && enemyType === 'spitter')).toHaveLength(3);
      expect(ofType('spitter')).toHaveLength(0);
    });

    it('the net takes three hits to break', () => {
      order('net');
      run(0.5);
      const [net] = ofType('web');
      shoot(net);
      shoot(net);
      expect(ofType('web')).toHaveLength(1);
      shoot(net);
      expect(ofType('web')).toHaveLength(0);
    });

    it('the net glues the nearest hand, the other one shoots it free', () => {
      const hands = { left: { x: -0.3, y: 1.3, z: -0.4 }, right: { x: 0.2, y: 1.3, z: -0.4 } };
      engine.setHands(hands);
      order('net');
      const events = run(5);
      expect(events.filter(({ type }) => type === 'gun-webbed')).toHaveLength(1);
      expect(state.hitsTaken).toBe(0);
      state.webbed.left = 0;
      state.webbed.right = 2;
      expect(engine.firePlayerShot(hands.right, { x: 0, y: 0, z: -1 }, 'right')).toEqual([]);
      engine.firePlayerShot(hands.left, { x: 0, y: 0, z: -1 }, 'left');
      expect(state.webbed.right).toBe(2);
      const cut = engine.firePlayerShot(hands.left, { x: 1, y: 0, z: 0 }, 'left');
      expect(cut[0]).toEqual({ type: 'gun-freed', gun: 'right' });
      expect(state.webbed.right).toBe(0);
    });

    it('never glue both guns', () => {
      engine.setHands({ left: { x: -0.3, y: 1.3, z: -0.4 }, right: { x: 0.2, y: 1.3, z: -0.4 } });
      for (let i = 0; i < 4; i++) {
        order('net');
        run(1, () => expect(state.webbed.left * state.webbed.right).toBe(0));
      }
      run(4, () => expect(state.webbed.left * state.webbed.right).toBe(0));
    });
  });
});
