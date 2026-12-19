import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import { bannerText, hudLine } from './pocket-ace-hud';

describe('pocket ace hud', () => {
  it('shows shields as marks and the overdrive as ready when full', () => {
    const state = new PocketAceEngine().getState();
    state.shields = 2;
    state.charges = 4;
    state.score = 120;
    expect(hudLine(state)).toBe('SCORE 120   SHIELDS OO   OVERDRIVE READY');
  });

  it('shows the wave name only while its banner lasts', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    expect(bannerText(engine.getState())).toBe('WAVE 1');
    engine.getState().bannerS = 0;
    expect(bannerText(engine.getState())).toBe('');
  });
});
