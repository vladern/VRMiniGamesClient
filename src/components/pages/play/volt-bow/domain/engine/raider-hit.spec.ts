import { describe, expect, it } from 'vitest';
import { RAIDERS } from '../volt-bow.constants';
import type { RaiderKind } from '../volt-bow.types';
import { YARD_Y } from '../yard.constants';
import { newRaider } from './raider-march';
import { raiderHit } from './raider-hit';

/** Straight arrow along the yard at a height over it, against a raider in the middle. */
function shootAt(kind: RaiderKind, height: number, x = 0, fromZ = 1, yaw = 0) {
  const raider = { ...newRaider(1, kind, 'bridge', 0, 1), yaw, pos: { x: 0, y: YARD_Y, z: -10 } };
  const y = YARD_Y + height;
  return raiderHit({ x, y, z: -10 + fromZ }, { x, y, z: -10 - fromZ }, raider)?.part ?? null;
}

describe('raiderHit', () => {
  it('tells the head from the body', () => {
    expect(shootAt('grunt', RAIDERS.grunt.head.y)).toBe('head');
    expect(shootAt('grunt', 0.7)).toBe('body');
  });

  it('misses beside and over the raider', () => {
    expect(shootAt('grunt', 0.7, 0.8)).toBeNull();
    expect(shootAt('grunt', 2.2)).toBeNull();
  });

  it('is stopped by the shield, but not over it, under it or from behind', () => {
    expect(shootAt('guard', 0.9)).toBe('shield');
    expect(shootAt('guard', 1.62)).toBe('head');
    expect(shootAt('guard', 0.2)).toBe('body');
    expect(shootAt('guard', 0.9, 0, -1)).toBe('body');
  });

  it('leaves its side open when it walks across', () => {
    expect(shootAt('guard', 0.9, 0, 1, Math.PI / 2)).toBe('body');
  });

  it('finds a raider that a fast arrow jumps over in one step', () => {
    expect(shootAt('grunt', 0.7, 0, 5)).toBe('body');
  });
});
