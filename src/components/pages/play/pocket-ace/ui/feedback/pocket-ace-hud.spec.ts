import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import type { PocketAceState } from '../../domain/pocket-ace.types';
import { hudCells, wallLine, wallTitle } from './pocket-ace-hud';

const hudLine = (state: PocketAceState): string => hudCells(state).map(({ label, value }) => `${label} ${value}`).join('   ');

describe('pocket ace hud', () => {
  it('shows shields as marks and the overdrive as ready when full', () => {
    const state = new PocketAceEngine().getState();
    state.shields = 2;
    state.charges = 4;
    state.score = 120;
    expect(hudLine(state)).toBe('SECTOR 1-1   SCORE 120   SHIELDS OO   OVERDRIVE READY');
  });

  it('shows the multiplier and the bomb in Arcade', () => {
    const engine = new PocketAceEngine();
    engine.startGame('arcade');
    engine.getState().multiplier = 3;
    expect(hudLine(engine.getState())).toBe('WAVE 1   SCORE 0   MULTIPLIER x3   BOMB READY');
    expect(wallLine(engine.getState())).toBe('WAVE 1  0');
  });

  it('shows the wave name first and then a hint', () => {
    const engine = new PocketAceEngine();
    engine.startGame();
    expect(wallTitle(engine.getState(), false, 'PRESS A')).toBe('WAVE 1');
    engine.getState().bannerS = 0;
    expect(wallTitle(engine.getState(), false, 'PRESS A')).toContain('FIRES BY ITSELF');
    expect(wallTitle(engine.getState(), true, 'PRESS A')).toBe('PAUSED');
  });
});
