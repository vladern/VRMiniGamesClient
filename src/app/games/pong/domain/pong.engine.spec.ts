import { describe, expect, it } from 'vitest';
import { PONG_HEIGHT, PONG_WIDTH, PongEngine, WIN_SCORE } from './pong.engine';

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
});
