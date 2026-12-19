import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import { fightLevel, trackFor } from './track-for';

describe('trackFor', () => {
  it('follows the campaign', () => {
    const engine = new PocketAceEngine();
    expect(trackFor(engine.getState()).now).toBe('dome');
    engine.startGame('campaign', 1);
    expect(trackFor(engine.getState())).toEqual({ now: 'sector-2', next: 'boss' });
    engine.getState().boss = 'prism';
    expect(trackFor(engine.getState())).toEqual({ now: 'boss', next: 'sector-3' });
    expect(fightLevel(engine.getState())).toBe(0);
  });
});
