import { describe, expect, it } from 'vitest';
import { newRaider } from '../../../domain/engine/raider-march';
import type { Raider } from '../../../domain/volt-bow.types';
import { raiderPose } from './raider-pose';

const raider = (changes: Partial<Raider>): Raider => ({ ...newRaider(1, 'grunt', 'bridge', 0, 1), ...changes });

describe('raiderPose', () => {
  it('moves the legs against each other while it walks', () => {
    const { turns } = raiderPose(raider({ walked: 1 }));
    expect(turns.leg_l).toBeCloseTo(-turns.leg_r);
  });

  it('raises the arms and has them down when the blow lands', () => {
    const raised = raiderPose(raider({ isAttacking: true, blowS: 0.3 })).turns.arm_l;
    const landed = raiderPose(raider({ isAttacking: true, blowS: 0 })).turns.arm_l;
    expect(raised).toBeLessThan(-2.4);
    expect(landed).toBeCloseTo(-0.9);
  });

  it('leans back and flashes when an arrow hurts it', () => {
    expect(raiderPose(raider({ hurtS: 0 }))).toMatchObject({ flash: 1 });
    expect(raiderPose(raider({ hurtS: 0 })).lean).toBeLessThan(0);
  });
});
