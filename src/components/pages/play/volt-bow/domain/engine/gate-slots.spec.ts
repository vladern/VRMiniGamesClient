import { describe, expect, it } from 'vitest';
import type { Raider, RouteId } from '../volt-bow.types';
import { GATE } from '../yard.constants';
import { SLOTS } from './gate-slots';
import { isInside, march, metersLeft, newRaider } from './raider-march';

const WAYS: readonly RouteId[] = ['ramp', 'bridge', 'canal'];

/** A crowd that comes by the three ways, close to each other. */
function crowd(count: number): Raider[] {
  return Array.from({ length: count }, (_, i) => {
    const raider = newRaider(i, i % 4 === 3 ? 'guard' : 'grunt', WAYS[i % 3], [-0.7, 0.5, -0.1, 0.8][i % 4], 1);
    raider.at = metersLeft(raider) - 9 - i * 0.7;
    return raider;
  });
}

function walk(raiders: Raider[], seconds: number): number {
  let blows = 0;
  for (let t = 0; t < seconds; t += 1 / 60) blows += march(raiders, 1 / 60, false).length;
  return blows;
}

describe('the places at the doors', () => {
  it('lets five raiders hit the gate at once, each in its own place', () => {
    const raiders = crowd(9);
    walk(raiders, 20);
    const hitting = raiders.filter(({ isAttacking }) => isAttacking);
    expect(hitting).toHaveLength(SLOTS.length);
    const places = hitting.map(({ pos }) => pos.z - GATE.z).sort((a, b) => a - b);
    [...SLOTS].sort((a, b) => a - b).forEach((slot, i) => expect(places[i]).toBeCloseTo(slot, 1));
    expect(walk(raiders, 13)).toBeGreaterThanOrEqual(45);
  });

  it('gives the place of one that falls to the next in line', () => {
    const raiders = crowd(7);
    walk(raiders, 20);
    raiders.splice(raiders.findIndex(({ slot }) => slot === 0), 1);
    walk(raiders, 6);
    expect(raiders.filter(({ isAttacking }) => isAttacking)).toHaveLength(SLOTS.length);
  });

  it('lets them all in once the gate has fallen', () => {
    let raiders = crowd(7);
    walk(raiders, 20);
    for (let t = 0; t < 8; t += 1 / 60) {
      expect(march(raiders, 1 / 60, false, true)).toEqual([]);
      raiders = raiders.filter((raider) => !isInside(raider));
    }
    expect(raiders).toEqual([]);
  });
});
