import { describe, expect, it } from 'vitest';
import { VoltBowEngine } from '../volt-bow.engine';
import { YARD_Y } from '../yard.constants';
import { arrowTarget } from './arrow-target';

const state = new VoltBowEngine().getState();
const from = { x: -4, y: -0.2, z: -5 };
const to = { x: -11, y: -0.2, z: -13.8 };

describe('what an arrow finds in the yard', () => {
  it('is the block while it hangs, and nothing there once it has fallen', () => {
    expect(arrowTarget(from, to, state)?.at.z).toBeCloseTo(-9.35, 0);
    expect(arrowTarget(from, to, { ...state, traps: { bridge: null, block: 1.2 } })).toBeNull();
  });

  it('is the trunk of a tree, that sends it back towards who shot', () => {
    const hit = arrowTarget({ x: 7.3, y: 2, z: -30 }, { x: 7.3, y: 2, z: -40 }, state);
    expect(hit?.at.z).toBeCloseTo(-35.65, 1);
    expect(hit?.target).toMatchObject({ what: 'yard', normal: { z: 1 } });
  });

  it('is the bottom of the pit behind the tower', () => {
    expect(arrowTarget({ x: 15, y: YARD_Y, z: -16 }, { x: 15, y: -8, z: -16.5 }, state)?.at.y).toBeCloseTo(-6.2, 1);
  });
});
