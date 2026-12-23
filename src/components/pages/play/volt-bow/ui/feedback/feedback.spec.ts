import { describe, expect, it } from 'vitest';
import { VoltBowEngine } from '../../domain/volt-bow.engine';
import type { VoltBowState } from '../../domain/volt-bow.types';
import { accuracy, boardText } from './board-text';
import { hintFor } from './hint-for';
import { soundFor } from './sound-for';

const state = (changes: Partial<VoltBowState>): VoltBowState => ({ ...new VoltBowEngine().getState(), ...changes });

describe('boardText', () => {
  it('says how to start', () => {
    expect(boardText(state({}), false).lines[0]).toContain('GONG');
  });

  it('shows what is left of the barrier', () => {
    const [, bar] = boardText(state({ status: 'wave', wave: 1, barrier: 31 }), false).lines;
    expect(bar).toContain('████░░░░░░');
  });

  it('has no accuracy to divide by zero', () => {
    expect(accuracy(state({}))).toBe(0);
    expect(accuracy(state({ shots: 8, hits: 6 }))).toBe(75);
  });
});

describe('hintFor', () => {
  it('teaches one step at a time and then goes away', () => {
    expect(hintFor(state({}), null, true, false)[0]).toContain('CONTROLLERS');
    expect(hintFor(state({}), null, false, false)[0]).toContain('HOLD');
    expect(hintFor(state({ status: 'wave', score: 100 }), null, true, true)).toEqual([]);
  });
});

describe('soundFor', () => {
  it('sounds on the side where it happens, and weaker from afar', () => {
    const near = soundFor({ type: 'raider-down', at: { x: -2, y: -3, z: -7 } })!;
    const far = soundFor({ type: 'raider-down', at: { x: -2, y: -3, z: -28 } })!;
    expect(near[1].pan).toBeLessThan(far[1].pan!);
    expect(near[1].volume).toBeGreaterThan(far[1].volume!);
  });
});
