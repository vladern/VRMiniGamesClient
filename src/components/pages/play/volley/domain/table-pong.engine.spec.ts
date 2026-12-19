import { describe, expect, it } from 'vitest';
import { TablePongEngine } from './table-pong.engine';
import type { TablePongEvent } from './table-pong.types';
import {
  BALL_R,
  MAX_SPEED,
  P1_Z_MAX,
  P1_Z_MIN,
  PADDLE_DEPTH,
  PADDLE_MAX_X,
  SERVE_DELAY,
  SERVE_SPEED,
  TABLE_HALF_L,
  TABLE_HALF_W,
  WIN_SCORE_TABLE,
} from './table-pong.constants';
import { predictCrossingX, reflectWithin } from './table-pong-physics';

const DT = 1 / 90;

function seeded(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

function run(engine: TablePongEngine, seconds: number, onStep?: (ev: TablePongEvent[]) => void): TablePongEvent[] {
  const all: TablePongEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const ev = engine.step(DT);
    onStep?.(ev);
    all.push(...ev);
  }
  return all;
}

/** Puts the ball in flight at a given spot and velocity, past the serve delay. */
function launch(engine: TablePongEngine, x: number, z: number, vx: number, vz: number): void {
  const s = engine.getState();
  s.serveDelay = 0;
  s.ballX = x;
  s.ballZ = z;
  s.ballVx = vx;
  s.ballVz = vz;
  s.spin = 0;
}

describe('reflectWithin', () => {
  it('folds positions back between the rails', () => {
    expect(reflectWithin(0.3, 0.5)).toBeCloseTo(0.3);
    expect(reflectWithin(0.7, 0.5)).toBeCloseTo(0.3);
    expect(reflectWithin(-0.7, 0.5)).toBeCloseTo(-0.3);
    expect(reflectWithin(1.7, 0.5)).toBeCloseTo(-0.3);
  });
});

describe('predictCrossingX', () => {
  it('returns null when the ball moves away from the line', () => {
    expect(predictCrossingX(0, 0, 0.2, -1, 0.8)).toBeNull();
  });

  it('accounts for rail bounces', () => {
    const x = predictCrossingX(0, 0, 1, 1, 1.0);
    expect(x).not.toBeNull();
    expect(Math.abs(x!)).toBeLessThanOrEqual(TABLE_HALF_W - BALL_R + 1e-9);
  });
});

describe('TablePongEngine', () => {
  it('waits for the serve delay, then serves at serve speed', () => {
    const engine = new TablePongEngine('2p', { random: seeded([0.2, 0.5]) });
    engine.step(SERVE_DELAY / 2);
    expect(engine.getState().ballVz).toBeCloseTo(0.001, 3);
    engine.step(SERVE_DELAY);
    const s = engine.getState();
    expect(Math.hypot(s.ballVx, s.ballVz)).toBeCloseTo(SERVE_SPEED, 5);
  });

  it('keeps the paddle target inside the player zone', () => {
    const engine = new TablePongEngine('2p');
    engine.setPaddleTarget(5, -5);
    engine.step(DT);
    const s = engine.getState();
    expect(s.p1X).toBeCloseTo(PADDLE_MAX_X);
    expect(s.p1Z).toBeCloseTo(P1_Z_MIN);
    engine.setPaddleTarget(-5, 5);
    engine.step(DT);
    expect(engine.getState().p1X).toBeCloseTo(-PADDLE_MAX_X);
    expect(engine.getState().p1Z).toBeCloseTo(P1_Z_MAX);
  });

  it('bounces off the side rails and reports a wall event', () => {
    const engine = new TablePongEngine('2p');
    launch(engine, TABLE_HALF_W - BALL_R - 0.005, 0, 1, 0.8);
    const ev = engine.step(DT);
    expect(ev.some((e) => e.type === 'wall')).toBe(true);
    expect(engine.getState().ballVx).toBeLessThan(0);
  });

  it('returns a ball that hits the paddle center straight back, a bit faster', () => {
    const engine = new TablePongEngine('2p');
    engine.setPaddleTarget(0, P1_Z_MAX);
    engine.step(DT);
    launch(engine, 0, 0.4, 0, 1);
    const events = run(engine, 0.6);
    const hit = events.find((e) => e.type === 'paddle-p1');
    expect(hit).toBeDefined();
    const s = engine.getState();
    expect(s.ballVz).toBeLessThan(0);
    expect(Math.abs(s.ballVx)).toBeLessThan(0.05);
    expect(Math.abs(s.ballVz)).toBeGreaterThan(1);
    expect(s.rally).toBe(1);
  });

  it('sends edge hits out at an angle towards that edge (classic rule)', () => {
    const engine = new TablePongEngine('2p');
    engine.setPaddleTarget(0, P1_Z_MAX);
    engine.step(DT);
    launch(engine, 0.09, 0.4, 0, 1);
    run(engine, 0.5);
    const s = engine.getState();
    expect(s.ballVz).toBeLessThan(0);
    expect(s.ballVx).toBeGreaterThan(0.4);
  });

  it('a forward push at contact is a smash and speeds the ball up more', () => {
    const plain = new TablePongEngine('2p');
    plain.setPaddleTarget(0, P1_Z_MAX);
    plain.step(DT);
    launch(plain, 0, 0.5, 0, 1);
    run(plain, 0.5);
    const plainSpeed = Math.abs(plain.getState().ballVz);

    const smash = new TablePongEngine('2p');
    smash.setPaddleTarget(0, P1_Z_MAX);
    smash.step(DT);
    launch(smash, 0, 0.5, 0, 1);
    const events: TablePongEvent[] = [];
    let z = P1_Z_MAX;
    for (let i = 0; i < 60 && !events.some((e) => e.type === 'paddle-p1'); i++) {
      z -= 2.2 * DT; // hand pushing towards the rival at 2.2 m/s
      smash.setPaddleTarget(0, z);
      events.push(...smash.step(DT));
    }
    const hit = events.find((e) => e.type === 'paddle-p1');
    expect(hit?.shotTag).toBe('smash');
    expect(Math.abs(smash.getState().ballVz)).toBeGreaterThan(plainSpeed);
  });

  it('the harder the forward push, the faster the ball leaves', () => {
    const returnSpeed = (push: number): { speed: number; tag: unknown } => {
      const engine = new TablePongEngine('2p');
      engine.setPaddleTarget(0, P1_Z_MAX);
      engine.step(DT);
      launch(engine, 0, 0.62, 0, 0.8);
      let z = P1_Z_MAX;
      for (let i = 0; i < 90; i++) {
        z -= push * DT;
        engine.setPaddleTarget(0, z);
        const hit = engine.step(DT).find((e) => e.type === 'paddle-p1');
        if (hit) return { speed: Math.abs(engine.getState().ballVz), tag: hit.shotTag };
      }
      throw new Error('no hit');
    };
    const still = returnSpeed(0);
    const soft = returnSpeed(0.4);
    const hard = returnSpeed(1.2);
    expect(soft.speed).toBeGreaterThan(still.speed + 0.1);
    expect(soft.tag).toBeNull();
    expect(hard.speed).toBeGreaterThan(soft.speed + 0.3);
    expect(hard.tag).toBe('smash');
  });

  it('a sudden fast push never passes through the ball', () => {
    for (let gap = 0.005; gap < 0.12; gap += 0.005) {
      const engine = new TablePongEngine('2p');
      engine.setPaddleTarget(0, P1_Z_MAX);
      for (let i = 0; i < 20; i++) engine.step(DT);
      launch(engine, 0, P1_Z_MAX - PADDLE_DEPTH / 2 - BALL_R - gap, 0, MAX_SPEED);
      const events: TablePongEvent[] = [];
      for (let i = 1; i <= 6; i++) {
        engine.setPaddleTarget(0, P1_Z_MAX - i * 4 * DT);
        events.push(...engine.step(DT));
      }
      expect(events.some((e) => e.type === 'paddle-p1'), `gap ${gap}`).toBe(true);
    }
  });

  it('a sideways sweep at contact is a curve and adds spin', () => {
    const engine = new TablePongEngine('2p');
    engine.setPaddleTarget(-0.4, P1_Z_MAX);
    engine.step(DT);
    launch(engine, 0, 0.55, 0, 1);
    const events: TablePongEvent[] = [];
    let x = -0.4;
    for (let i = 0; i < 60 && !events.some((e) => e.type === 'paddle-p1'); i++) {
      x += 1.6 * DT;
      engine.setPaddleTarget(x, P1_Z_MAX);
      events.push(...engine.step(DT));
    }
    const hit = events.find((e) => e.type === 'paddle-p1');
    expect(hit?.shotTag).toBe('curve');
    expect(engine.getState().spin).toBeGreaterThan(0);
  });

  it('never exceeds the max speed and keeps moving along z', () => {
    const engine = new TablePongEngine('2p');
    launch(engine, 0, 0, 3, 0.2);
    engine.getState().spin = 2;
    for (let i = 0; i < 200; i++) {
      engine.step(DT);
      const s = engine.getState();
      if (s.serveDelay > 0) break;
      const speed = Math.hypot(s.ballVx, s.ballVz);
      expect(Math.abs(s.ballVz)).toBeGreaterThanOrEqual(speed * 0.45 - 1e-9);
    }
    const rally = new TablePongEngine('2p');
    rally.setPaddleTarget(0, P1_Z_MAX);
    rally.step(DT);
    launch(rally, 0, 0.4, 0, MAX_SPEED);
    run(rally, 0.3);
    expect(Math.hypot(rally.getState().ballVx, rally.getState().ballVz)).toBeLessThanOrEqual(MAX_SPEED + 1e-9);
  });

  it('scores for P2 when the ball passes P1 and serves back towards P1', () => {
    const engine = new TablePongEngine('2p');
    engine.setPaddleTarget(PADDLE_MAX_X, P1_Z_MAX);
    engine.step(DT);
    launch(engine, -0.3, 0.6, 0, 1.5);
    const events = run(engine, 0.5);
    expect(events.some((e) => e.type === 'score-p2')).toBe(true);
    const s = engine.getState();
    expect(s.p2Score).toBe(1);
    expect(s.rally).toBe(0);
    expect(s.serveDelay).toBeGreaterThan(0);
    expect(s.ballVz).toBeGreaterThan(0);
  });

  it('ends the match at the win score', () => {
    const engine = new TablePongEngine('2p');
    engine.getState().p1Score = WIN_SCORE_TABLE - 1;
    launch(engine, 0.35, -0.7, 0, -1.5);
    run(engine, 0.4);
    expect(engine.getState().winner).toBe('P1');
    const frozen = engine.step(DT);
    expect(frozen).toEqual([]);
  });

  it('the AI returns a straightforward ball on every difficulty', () => {
    for (const diff of ['chill', 'arcade', 'pro'] as const) {
      const engine = new TablePongEngine('ai', { random: seeded([0.5, 0.9, 0.5]) });
      engine.setDifficulty(diff);
      launch(engine, 0.1, 0.2, -0.15, -0.8);
      const events = run(engine, 2.5);
      expect(events.some((e) => e.type === 'paddle-p2'), diff).toBe(true);
    }
  });

  it('a pro AI wins more points against a frozen player than it concedes', () => {
    let seed = 5;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const engine = new TablePongEngine('ai', { random });
    engine.setDifficulty('pro');
    engine.setPaddleTarget(PADDLE_MAX_X, P1_Z_MAX);
    run(engine, 40);
    const s = engine.getState();
    expect(s.p2Score).toBeGreaterThan(s.p1Score);
  });

  it('mirrors the host snapshot for the guest', () => {
    const host = new TablePongEngine('2p');
    launch(host, 0.2, 0.3, 0.4, -1);
    host.getState().p1Score = 3;
    host.getState().p1X = 0.1;
    host.getState().p1Z = P1_Z_MAX;
    const guest = new TablePongEngine('2p');
    guest.applyMirroredHostSnapshot(host.getSnapshot());
    const g = guest.getState();
    expect(g.ballX).toBeCloseTo(-0.2);
    expect(g.ballZ).toBeCloseTo(-0.3);
    expect(g.ballVz).toBeCloseTo(1);
    expect(g.p2Score).toBe(3);
    expect(g.p2X).toBeCloseTo(-0.1);
    expect(g.p2Z).toBeCloseTo(-P1_Z_MAX);
    expect(g.approachingPlayer).toBe(true);
  });

  it('uses the remote paddle for P2 in online play, clamped to its zone', () => {
    const engine = new TablePongEngine('2p');
    engine.setOpponentPaddle(0.2, 0);
    engine.step(DT);
    const s = engine.getState();
    expect(s.p2X).toBeCloseTo(0.2);
    expect(s.p2Z).toBeCloseTo(-P1_Z_MIN);
  });

  it('pauses and syncs match meta', () => {
    const engine = new TablePongEngine('ai');
    engine.togglePause();
    expect(engine.step(DT)).toEqual([]);
    engine.syncMatchMeta({ p1Score: 2, p2Score: 4, rally: 1, bestRally: 6, paused: false, winner: null });
    const s = engine.getState();
    expect([s.p1Score, s.p2Score, s.bestRally, s.paused]).toEqual([2, 4, 6, false]);
  });

  it('does not tunnel through the paddle at max speed', () => {
    const engine = new TablePongEngine('2p');
    engine.setPaddleTarget(0, P1_Z_MAX);
    engine.step(DT);
    launch(engine, 0, P1_Z_MAX - PADDLE_DEPTH - BALL_R - 0.01, 0, MAX_SPEED);
    const events = run(engine, 0.1);
    expect(events.some((e) => e.type === 'paddle-p1')).toBe(true);
    expect(engine.getState().ballZ).toBeLessThan(TABLE_HALF_L);
  });
});

describe('TablePongEngine AI misses', () => {
  it('an arcade AI concedes points to a player who always returns the ball', () => {
    let seed = 11;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const engine = new TablePongEngine('ai', { random });
    engine.setDifficulty('arcade');
    for (let t = 0; t < 60 && !engine.getState().winner; t += DT) {
      const s = engine.getState();
      engine.setPaddleTarget(s.approachingPlayer ? s.predictedX : s.p1X, P1_Z_MAX);
      engine.step(DT);
    }
    expect(engine.getState().p1Score).toBeGreaterThan(0);
  });
});
