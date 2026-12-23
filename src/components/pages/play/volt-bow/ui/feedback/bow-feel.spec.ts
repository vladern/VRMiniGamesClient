import { describe, expect, it } from 'vitest';
import type { BowHold } from '../input/bow-hold.types';
import { BowFeel } from './bow-feel';

const AT = { x: 0, y: 1, z: 0 };
const hold = (changes: Partial<BowHold>): BowHold => ({
  rest: AT, forward: AT, up: AT, pull: 0, isDrawing: false, isCharged: false, arrow: { nock: AT, dir: AT }, isInReach: false, isMirrored: false, ...changes,
});
const draw = (pull: number): BowHold => hold({ isDrawing: true, pull });

describe('BowFeel', () => {
  it('ticks in both hands, harder the longer the draw, and is quiet while the string is still', () => {
    const feel = new BowFeel();
    feel.next(draw(0), 0.01);
    const [soft] = feel.next(draw(0.2), 0.01).pulses;
    expect(feel.next(draw(0.2), 0.01)).toEqual({ pulses: [], sounds: [] });
    const hard = feel.next(draw(0.9), 0.01).pulses;
    expect(hard.map(({ hand }) => hand).sort()).toEqual(['bow', 'string']);
    expect(hard[0].intensity).toBeGreaterThan(soft.intensity);
  });

  it('strains now and then at full draw', () => {
    const feel = new BowFeel();
    feel.next(draw(1), 0.01);
    feel.next(draw(1), 0.6);
    expect(feel.next(draw(1), 0.6).pulses).toHaveLength(2);
  });

  it('clicks once when the arrow is in place, and sounds when a new one comes', () => {
    const feel = new BowFeel();
    expect(feel.next(hold({ isInReach: true }), 0.01).sounds[0][0]).toBe('nock');
    expect(feel.next(hold({ isInReach: true }), 0.01).sounds).toEqual([]);
    feel.next(hold({ arrow: null }), 0.01);
    expect(feel.next(hold({}), 0.01).sounds[0][0]).toBe('fetch');
  });

  it('shakes the hand of the bow four times after a shot, weaker each time', () => {
    const feel = new BowFeel();
    feel.shoot(1);
    const shakes = Array.from({ length: 30 }, () => feel.next(hold({}), 0.01).pulses).flat();
    expect(shakes).toHaveLength(4);
    expect(shakes[3].intensity).toBeLessThan(shakes[0].intensity);
  });
});
