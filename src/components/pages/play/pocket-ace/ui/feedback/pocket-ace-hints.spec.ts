import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import { CAMPAIGN } from '../../domain/pocket-ace-waves.constants';
import { LED_LINE } from '../scene/dome/led-text';
import { hintFor } from './pocket-ace-hints';

describe('hintFor', () => {
  const engine = new PocketAceEngine();
  engine.startGame();
  const state = engine.getState();

  it('teaches one thing at a time and then goes quiet', () => {
    expect(hintFor(state, 'PULL THE TRIGGER')).toContain('FIRES BY ITSELF');
    state.wave = 3;
    expect(hintFor(state, 'PULL THE TRIGGER')).toBe('');
    state.charges = 4;
    expect(hintFor(state, 'PULL THE TRIGGER')).toContain('OVERDRIVE');
    state.charges = 0;
  });

  it('explains every new enemy in the wave that brings it, in lines that fit the wall', () => {
    state.waveS = 0;
    for (const [wave, kind] of [[5, 'scissor'], [7, 'sower'], [10, 'warden'], [9, 'prism'], [14, 'reactor'], [4, 'hive']] as const) {
      state.wave = wave;
      const hint = hintFor(state, 'PULL THE TRIGGER');
      expect(hint).not.toBe('');
      expect(CAMPAIGN[wave].groups.map((g) => g.kind)).toContain(kind);
      expect(Math.max(...hint.split('\n').map((line) => line.length))).toBeLessThanOrEqual(LED_LINE);
    }
  });
});
