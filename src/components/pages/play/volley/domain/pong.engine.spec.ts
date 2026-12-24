import { describe, expect, it } from 'vitest';
import { PongEngine } from './pong.engine';
import { PONG_HEIGHT, PONG_WIDTH, WIN_SCORE } from './pong.constants';

const IDLE = { p1Up: false, p1Down: false, p2Up: false, p2Down: false };

describe('PongEngine', () => {
  it('moves paddles within court boundaries', () => {
    const engine = new PongEngine('2p');
    for (let i = 0; i < 30; i++) {
      engine.step(0.05, { ...IDLE, p1Up: true, p2Down: true });
    }
    expect(engine.getState().p1Y).toBe(0);
    expect(engine.getState().p2Y).toBeLessThanOrEqual(PONG_HEIGHT);
  });

  it('bounces ball off top/bottom walls and awards points when ball exits court', () => {
    const engine = new PongEngine('2p');
    const state = engine.getState();
    state.ballX = PONG_WIDTH - 2;
    state.ballY = 10;
    state.ballVX = 300;
    state.ballVY = -250;

    engine.step(0.03, IDLE);
    expect(engine.getState().p1Score).toBe(1);
    expect(engine.getState().ballX).toBe(PONG_WIDTH / 2);
  });

  it('declares winner when reaching WIN_SCORE', () => {
    const engine = new PongEngine('ai');
    const state = engine.getState();
    state.p1Score = WIN_SCORE - 1;
    state.ballX = PONG_WIDTH - 1;
    state.ballVX = 400;

    engine.step(0.02, IDLE);
    expect(engine.getState().winner).toBe('P1');
  });

  it('syncs match score, bestRally, and pause state across view switches', () => {
    const engine = new PongEngine('ai');
    engine.syncMatchMeta({ p1Score: 2, p2Score: 5, bestRally: 6, paused: true, winner: null });
    expect(engine.getState().p1Score).toBe(2);
    expect(engine.getState().p2Score).toBe(5);
    expect(engine.getState().bestRally).toBe(6);
    expect(engine.getState().paused).toBe(true);
  });

  it('clamps remote P2 paddle updates and applies host snapshots without overwriting local P2', () => {
    const engine = new PongEngine('2p');
    engine.setP2Y(9999);
    expect(engine.getState().p2Y).toBeLessThan(PONG_HEIGHT);

    engine.setP2Y(140);
    engine.applyRemoteSnapshot({
      p1Y: 90,
      p2Y: 10,
      ballX: 300,
      ballY: 200,
      ballVX: -250,
      ballVY: 80,
      p1Score: 3,
      p2Score: 4,
      rally: 5,
      bestRally: 7,
      paused: false,
      winner: null,
    });
    expect(engine.getState().p1Y).toBe(90);
    expect(engine.getState().p2Y).toBe(140);
    expect(engine.getState().ballX).toBe(300);
    expect(engine.getState().p2Score).toBe(4);
  });

  it('respects AI difficulty reaction zones and applies serveDelay after a point', () => {
    const chill = new PongEngine('ai');
    chill.setDifficulty('chill');
    const st = chill.getState();
    st.ballX = PONG_WIDTH * 0.25;
    st.ballY = 30;
    st.ballVX = 280;
    st.ballVY = 0;
    chill.step(0.05, IDLE);
    // Before reactX (0.48 * 720), chill AI holds near center instead of locking onto extreme edge
    expect(st.p2Y).toBeCloseTo((PONG_HEIGHT - 84) / 2, 1);

    // Scoring triggers a serveDelay pause before ball launches
    st.ballX = PONG_WIDTH + 2;
    chill.step(0.02, IDLE);
    expect(st.p1Score).toBe(1);
    expect(st.serveDelay).toBeGreaterThan(0);
    const frozenX = st.ballX;
    chill.step(0.05, IDLE);
    expect(st.ballX).toBe(frozenX);
  });

  it('curves the ball of both players when the paddle sweeps, also when a pointer moves it', () => {
    for (const side of ['P1', 'P2'] as const) {
      const engine = new PongEngine('2p');
      const state = engine.getState();
      const isFirst = side === 'P1';
      Object.assign(state, { ballX: isFirst ? 100 : PONG_WIDTH - 100, ballY: 220, ballVX: isFirst ? -320 : 320, ballVY: 0 });
      let y = 140;
      for (let i = 0; i < 20 && state.rally === 0; i++) {
        y += 6;
        if (isFirst) state.p1Y = y;
        else engine.setP2Y(y);
        engine.step(1 / 60, IDLE);
      }
      expect(state.rally).toBe(1);
      expect(state.shotTag).toBe('curve');
      expect(state.spinY).toBeGreaterThan(90);
    }
  });
});
