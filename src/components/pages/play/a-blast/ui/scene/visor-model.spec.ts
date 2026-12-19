import { describe, expect, it } from 'vitest';
import { createAblastState } from '../../domain/engine/ablast-state';
import { visorModel } from './visor-model';

const context = {
  inVr: true,
  reducedMotion: false,
  accent: '#123456',
  onForS: 0.45,
  canRestart: false,
  message: null,
  hint: null,
};

describe('visorModel', () => {
  it('shows the menu panel only in the headset', () => {
    const state = createAblastState(10);
    expect(visorModel(state, context)).toMatchObject({ boot: 1, panel: { title: 'A-BLAST' } });
    expect(visorModel(state, { ...context, inVr: false })).toMatchObject({ boot: 0, panel: null });
  });

  it('powers up at the start of a run', () => {
    const state = { ...createAblastState(10), status: 'playing' as const };
    expect(visorModel(state, context)).toMatchObject({ boot: 0.5, panel: null, weapon: { color: '#123456' } });
    expect(visorModel(state, { ...context, reducedMotion: true }).boot).toBe(1);
  });

  it('offers another run once the trigger is free again', () => {
    const state = { ...createAblastState(10), status: 'gameover' as const };
    expect(visorModel(state, context).panel?.prompt).toBe('');
    expect(visorModel(state, { ...context, canRestart: true }).panel?.prompt).toBe('PULL TRIGGER TO RETRY');
  });
});
