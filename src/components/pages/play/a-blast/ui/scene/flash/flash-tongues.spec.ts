import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../../../domain/ablast-weapons.constants';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { flashTongues } from './flash-tongues';
import { FLASH_LOOKS } from './flash-tongues.constants';

const IDS = Object.keys(WEAPONS) as AblastWeaponId[];
const SHOTS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('flashTongues', () => {
  for (const id of IDS) {
    it(`${id}: every flame goes out of the barrel, never back into the gun`, () => {
      for (const { dir, length } of SHOTS.flatMap((shot) => flashTongues(id, shot))) {
        expect(dir[2]).toBeLessThan(-0.05);
        expect(Math.hypot(...dir)).toBeCloseTo(1, 6);
        expect(length).toBeGreaterThan(0);
      }
    });

    it(`${id}: has one jet per bolt`, () => {
      expect(FLASH_LOOKS[id].jets).toBe(WEAPONS[id].bolts);
    });

    it(`${id}: is gone before the next shot`, () => {
      expect(FLASH_LOOKS[id].lastsS).toBeLessThan(WEAPONS[id].cooldown);
    });
  }

  it('changes from one shot to the next and repeats for the same shot', () => {
    expect(flashTongues('pulse', 1)).not.toEqual(flashTongues('pulse', 2));
    expect(flashTongues('pulse', 1)).toEqual(flashTongues('pulse', 1));
  });
});
