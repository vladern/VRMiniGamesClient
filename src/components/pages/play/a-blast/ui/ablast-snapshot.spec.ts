import { describe, expect, it } from 'vitest';
import { AblastEngine } from '../domain/ablast.engine';
import { cloneState, renderKey } from './ablast-snapshot';

describe('Volt Akimbo snapshot', () => {
  const playing = () => {
    const engine = new AblastEngine();
    engine.startGame();
    for (let i = 0; i < 240; i++) engine.step(1 / 60);
    return engine.getState();
  };

  it('copies the lists and what is in them', () => {
    const state = playing();
    const copy = cloneState(state);
    expect(copy).toEqual(state);
    expect(state.enemies.length).toBeGreaterThan(0);
    expect(copy.enemies[0]).not.toBe(state.enemies[0]);
  });

  it('asks for a new render on a hit but not on movement', () => {
    const state = cloneState(playing());
    const key = renderKey(state);
    state.enemies[0].x += 3;
    state.playerX += 1;
    expect(renderKey(state)).toBe(key);
    state.enemies[0].hitFlash = 0.1;
    expect(renderKey(state)).not.toBe(key);
  });

  it('asks for a new render when the deflector changes', () => {
    const state = cloneState(playing());
    const keys = [renderKey(state)];
    state.deflectorUp = true;
    keys.push(renderKey(state));
    state.deflectorEnergy = 0.5;
    keys.push(renderKey(state));
    state.deflectFlash = 0.2;
    keys.push(renderKey(state));
    expect(new Set(keys).size).toBe(4);
  });
});
