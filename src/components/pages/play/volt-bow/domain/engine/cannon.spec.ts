import { describe, expect, it } from 'vitest';
import { BLOW_EVERY_S, RAIDERS } from '../volt-bow.constants';
import type { Raider } from '../volt-bow.types';
import { GATE, YARD_Y } from '../yard.constants';
import { chargeOf, muzzleAt } from './cannon';
import { eyeYaw } from './raider-eye';
import { raiderHit } from './raider-hit';
import { march, metersLeft, newRaider } from './raider-march';

const { cannon, tanks } = RAIDERS.brute;
const STEP = 1 / 30;

/** Walks a machine to the place where it shoots. */
function inPlace(): Raider {
  const raider = newRaider(1, 'brute', 'bridge', 0.8, 1);
  for (let i = 0; i < 3000 && !raider.isAttacking; i++) march([raider], STEP, false);
  return raider;
}

describe('the cannon of the big machine', () => {
  it('stops far from the gate and shoots once for each charge', () => {
    const raider = inPlace();
    expect(metersLeft(raider)).toBeCloseTo(cannon!.rangeM, 1);
    let blows = 0;
    for (let s = 0; s < cannon!.chargeS * 3; s += STEP) blows += march([raider], STEP, false).length;
    expect(blows).toBe(3);
  });

  it('shows its eye to the player while it charges, and turns to the gate for the shot', () => {
    const raider = { ...newRaider(1, 'brute' as const, 'bridge' as const, 0, 1), pos: { x: 0, y: YARD_Y, z: -12 }, isAttacking: true };
    expect(eyeYaw({ ...raider, blowS: cannon!.chargeS / 2 })).toBeCloseTo(0);
    const atGate = { ...raider, blowS: 0 };
    expect(eyeYaw(atGate)).toBeCloseTo(Math.atan2(GATE.x, GATE.z + 12));
    expect(muzzleAt(atGate).x).toBeGreaterThan(0.8);
    expect(chargeOf(atGate)).toBe(1);
    expect(chargeOf({ kind: 'grunt', isAttacking: true, blowS: BLOW_EVERY_S })).toBeNull();
  });

  it('lets the others run past it', () => {
    const big = inPlace();
    const dog = { ...newRaider(2, 'grunt', 'bridge', big.lane, 1), at: big.at - 2 };
    for (let i = 0; i < 600; i++) march([big, dog], STEP, false);
    expect(dog.isAttacking).toBe(true);
  });

  it('does nothing while it is frozen', () => {
    const raider = { ...inPlace(), frozenS: 5 };
    const { blowS } = raider;
    for (let s = 0; s < 4; s += STEP) expect(march([raider], STEP, false)).toHaveLength(0);
    expect(raider.blowS).toBe(blowS);
  });

  it('has canisters that an arrow finds before the body, until they break', () => {
    const { turn } = tanks!.places[0];
    const raider = { ...newRaider(1, 'brute', 'bridge', 0, 1), yaw: 0, pos: { x: 0, y: 0, z: 0 } };
    const from = { x: Math.sin(turn) * 3, y: tanks!.y, z: Math.cos(turn) * 3 };
    const to = { x: 0, y: tanks!.y, z: 0 };
    expect(raiderHit(from, to, raider)).toMatchObject({ part: 'tank', tank: 0 });
    expect(raiderHit(from, to, { ...raider, spent: [0] })).toMatchObject({ part: 'body' });
  });
});
