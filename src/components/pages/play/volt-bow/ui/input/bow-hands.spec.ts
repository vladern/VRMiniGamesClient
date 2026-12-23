import { describe, expect, it } from 'vitest';
import { BOWL } from '../../domain/volt-bow.constants';
import type { Vec3 } from '../../domain/volt-bow.types';
import { BowHands } from './bow-hands';
import type { HandPose, HandPoses } from './bow-hold.types';

const hand = (x: number, y: number, z: number): HandPose => ({ pos: { x, y, z }, forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } });
/** Left hand ahead with the bow; the string is 13 cm behind it and 9.5 cm higher. */
const held = (right: Vec3): HandPoses => ({ left: hand(0, 1.3, -0.5), right: hand(right.x, right.y, right.z) });
const ON_STRING = held({ x: 0, y: 1.395, z: -0.37 });
const DRAWN = held({ x: 0, y: 1.395, z: 0.09 });
const ASIDE = held({ x: 0.4, y: 1, z: 0 });

describe('BowHands', () => {
  it('takes the string, draws and shoots when the trigger is let go', () => {
    const bow = new BowHands();
    bow.update(ON_STRING);
    bow.press('right');
    expect(bow.update(ON_STRING)).toMatchObject({ isDrawing: true, arrowHand: null });
    expect(bow.update(DRAWN)?.pull).toBeCloseTo(1);
    const shot = bow.release('right');
    expect(shot?.pull).toBeCloseTo(1);
    expect(shot?.dir.z).toBeCloseTo(-1);
    expect(bow.release('right')).toBeNull();
  });

  it('takes the string when the trigger was pressed on the way to it', () => {
    const bow = new BowHands();
    bow.update(ASIDE);
    bow.press('right');
    expect(bow.update(ASIDE)?.isDrawing).toBe(false);
    expect(bow.update(ON_STRING)?.isDrawing).toBe(true);
  });

  it('does nothing with the trigger away from the string or in the hand of the bow', () => {
    const bow = new BowHands();
    bow.update(ASIDE);
    bow.press('right');
    expect(bow.release('right')).toBeNull();
    bow.press('left');
    expect(bow.update(ON_STRING)?.isDrawing).toBe(false);
  });

  it('passes the bow to the other hand, but not while drawing', () => {
    const bow = new BowHands();
    bow.swap('left');
    expect(bow.bowHand).toBe('left');
    bow.swap('right');
    expect(bow.bowHand).toBe('right');
    bow.press('left');
    bow.update({ left: hand(0, 1.395, -0.37), right: hand(0, 1.3, -0.5) });
    bow.swap('left');
    expect(bow.bowHand).toBe('right');
  });

  it('lights the arrow in the bowl once, and spends it', () => {
    const bow = new BowHands();
    bow.update(ASIDE);
    expect(bow.isInBowl()).toBe(false);
    bow.update(held(BOWL));
    expect(bow.isInBowl()).toBe(true);
    bow.light();
    expect(bow.isInBowl()).toBe(false);
    expect(bow.update(ASIDE)?.isCharged).toBe(true);
    bow.spend();
    expect(bow.update(ASIDE)?.isCharged).toBe(false);
  });

  it('drops the draw when a controller turns off', () => {
    const bow = new BowHands();
    bow.press('right');
    bow.update(ON_STRING);
    expect(bow.update({ ...ON_STRING, right: null })).toBeNull();
    expect(bow.release('right')).toBeNull();
  });
});
