import { describe, expect, it } from 'vitest';
import { createAblastState } from '../../domain/engine/ablast-state';
import { visorModel } from './visor-model';

const context = {
  inVr: true,
  reducedMotion: false,
  accent: '#123456',
  onForS: 0.45,
  message: null,
  hint: null,
};

describe('visorModel', () => {
  it('stays off until a run starts', () => {
    expect(visorModel(createAblastState(10), context).boot).toBe(0);
  });

  it('powers up at the start of a run', () => {
    const state = { ...createAblastState(10), status: 'playing' as const };
    expect(visorModel(state, context)).toMatchObject({ boot: 0.5, weapon: { color: '#123456' } });
    expect(visorModel(state, { ...context, reducedMotion: true }).boot).toBe(1);
  });
});
