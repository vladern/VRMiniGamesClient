import { describe, expect, it } from 'vitest';
import { VoltBowEngine } from '../../domain/volt-bow.engine';
import { hintFor } from './hint-for';

describe('hintFor', () => {
  const state = { ...new VoltBowEngine().getState() };
  const flat = { isInVr: false, hasShot: false, lightKey: 'B' };

  it('teaches the explosive arrow after the first machine, until it is used', () => {
    const fighting = { ...state, status: 'wave' as const, wave: 1, score: 100 };
    expect(hintFor(fighting, null, flat)).toEqual(['B: EXPLOSIVE ARROW']);
    expect(hintFor(fighting, null, { ...flat, lightKey: null })).toEqual([]);
    expect(hintFor({ ...fighting, score: 0 }, null, flat).join()).toContain('GATE');
  });
});
