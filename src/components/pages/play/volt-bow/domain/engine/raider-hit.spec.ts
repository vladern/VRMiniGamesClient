import { describe, expect, it } from 'vitest';
import { RAIDERS, STREET_Y } from '../volt-bow.constants';
import type { RaiderKind } from '../volt-bow.types';
import { newRaider } from './raider-march';
import { raiderHit } from './raider-hit';

/** Straight arrow along the street at a height over it, against a raider in the middle. */
function shootAt(kind: RaiderKind, height: number, x = 0, fromZ = 1) {
  const raider = { ...newRaider(1, kind, 0, 1), pos: { x: 0, y: STREET_Y, z: -10 } };
  const y = STREET_Y + height;
  return raiderHit({ x, y, z: -10 + fromZ }, { x, y, z: -10 - fromZ }, raider)?.part ?? null;
}

describe('raiderHit', () => {
  it('tells the head from the body', () => {
    expect(shootAt('gacha', RAIDERS.gacha.head.y)).toBe('head');
    expect(shootAt('gacha', 0.7)).toBe('body');
  });

  it('misses beside and over the raider', () => {
    expect(shootAt('gacha', 0.7, 0.8)).toBeNull();
    expect(shootAt('gacha', 2.2)).toBeNull();
  });

  it('is stopped by the shield, but not over it, under it or from behind', () => {
    expect(shootAt('guard', 0.9)).toBe('shield');
    expect(shootAt('guard', 1.62)).toBe('head');
    expect(shootAt('guard', 0.2)).toBe('body');
    expect(shootAt('guard', 0.9, 0, -1)).toBe('body');
  });

  it('finds a raider that a fast arrow jumps over in one step', () => {
    expect(shootAt('gacha', 0.7, 0, 5)).toBe('body');
  });
});
