import { describe, expect, it } from 'vitest';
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
  it('tells the eye from the body, the ram and the legs', () => {
    expect(shootAt('grunt', 0.9)).toBe('eye');
    expect(shootAt('grunt', 0.9, 0, -1)).toBe('body');
    expect(shootAt('grunt', 1.3)).toBe('body');
    expect(shootAt('grunt', 0.4, 0.25)).toBe('body');
  });

  it('misses beside, over and between the legs of the raider', () => {
    expect(shootAt('grunt', 1.2, 0.8)).toBeNull();
    expect(shootAt('grunt', 0.4)).toBeNull();
    expect(shootAt('grunt', 2.2)).toBeNull();
  });

  it('is stopped by the shield, but not over it, under it or from behind', () => {
    expect(shootAt('guard', 0.9)).toBe('shield');
    expect(shootAt('guard', 1.32)).toBe('eye');
    expect(shootAt('guard', 0.2, 0.36)).toBe('body');
    expect(shootAt('guard', 1.1, 0, -1)).toBe('body');
  });

  it('shows its eye to the player when it walks across', () => {
    expect(shootAt('guard', 1.3, 0, 1, Math.PI / 2)).toBe('eye');
  });

  it('turns the head of the dog to the player only as far as its neck lets it', () => {
    expect(shootAt('grunt', 0.9, 0.24, 1, Math.PI / 2)).toBe('body');
    expect(shootAt('grunt', 0.9, 0.61, 1, Math.PI / 2)).toBe('eye');
  });

  it('finds a raider that a fast arrow jumps over in one step', () => {
    expect(shootAt('grunt', 0.9, 0, 5)).toBe('eye');
  });
});
