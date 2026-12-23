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

  it('leans back before a blow and forward when it lands', () => {
    expect(raiderPose(raider({ isAttacking: true, blowS: 0.25 })).lean).toBeLessThan(-0.25);
    expect(raiderPose(raider({ isAttacking: true, blowS: 0 })).lean).toBeCloseTo(0.42);
  });

  it('keeps its eye on the player wherever it walks', () => {
    expect(raiderPose(raider({ pos: { x: -10, y: 0, z: 0 }, yaw: 0 })).eyeTurn).toBeCloseTo(Math.PI / 2);
  });

  it('leans back and flashes when an arrow hurts it', () => {
    expect(raiderPose(raider({ hurtS: 0 }))).toMatchObject({ flash: 1 });
    expect(raiderPose(raider({ hurtS: 0 })).lean).toBeLessThan(0);
  });
});
