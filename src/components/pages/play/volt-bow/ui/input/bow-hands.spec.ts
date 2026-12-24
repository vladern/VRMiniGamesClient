import { describe, expect, it } from 'vitest';
import { NEXT_ARROW_S } from '../../domain/engine/bow-draw.constants';
import { BOWL } from '../../domain/volt-bow.constants';
import type { Vec3 } from '../../domain/volt-bow.types';
import { BowHands } from './bow-hands';
import type { BowHold, HandPose, HandPoses } from './bow-hold.types';

const hand = (x: number, y: number, z: number): HandPose => ({ pos: { x, y, z }, forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } });
/** Left hand ahead with the bow. The string is 18.6 cm behind the arrow rest, that is 6 cm over the hand. */
const held = (right: Vec3): HandPoses => ({ left: hand(0, 1.34, -0.5), right: hand(right.x, right.y, right.z) });
const ON_STRING = held({ x: 0, y: 1.4, z: -0.279 });
const DRAWN = held({ x: 0, y: 1.4, z: 0.221 });
const ASIDE = held({ x: 0.4, y: 1, z: 0 });
/** Far behind in line with the arrow, so that it doesn't move the aim. */
const EYE = { x: 0, y: 1.45, z: 3 };

const step = (bow: BowHands, hands: HandPoses, dt = 0.2): BowHold | null => bow.update(hands, EYE, dt);
function drawn(): BowHands {
  const bow = new BowHands();
  step(bow, ON_STRING);
  bow.press('right');
  step(bow, ON_STRING);
  step(bow, DRAWN);
  return bow;
}

describe('BowHands', () => {
  it('has the arrow in the free hand, and lines it up with the bow near the string', () => {
    const bow = new BowHands();
    expect(step(bow, ASIDE)?.arrow?.nock.x).toBeCloseTo(0.4);
    expect(step(bow, ON_STRING)).toMatchObject({ isInReach: true, isDrawing: false });
    expect(step(bow, held({ x: 0.05, y: 1.4, z: -0.279 }))?.arrow?.nock.x).toBeCloseTo(0);
  });

  it('draws with the trigger and shoots when it is let go', () => {
    const bow = drawn();
    const shot = bow.release('right');
    expect(shot?.pull).toBeCloseTo(1);
    expect(shot?.dir.z).toBeCloseTo(-1);
    expect(bow.release('right')).toBeNull();
  });

  it('brings the next arrow by itself after a moment', () => {
    const bow = drawn();
    bow.release('right');
    bow.spend();
    expect(step(bow, ASIDE, 0.01)?.arrow).toBeNull();
    expect(step(bow, ASIDE, NEXT_ARROW_S)?.arrow).not.toBeNull();
  });

  it('turns the bow back to its hand little by little after a shot', () => {
    const bow = new BowHands();
    step(bow, ON_STRING);
    bow.press('right');
    step(bow, ON_STRING);
    step(bow, held({ x: 0.3, y: 1.4, z: 0 }));
    bow.release('right');
    const turned = step(bow, ASIDE, 0.03)!.forward.x;
    expect(turned).toBeLessThan(-0.1);
    expect(step(bow, ASIDE, 0.05)!.forward.x).toBeGreaterThan(turned);
    expect(step(bow, ASIDE, 0.2)!.forward.x).toBeCloseTo(0);
  });

  it('takes the string when the trigger was pressed on the way to it', () => {
    const bow = new BowHands();
    step(bow, ASIDE);
    bow.press('right');
    expect(step(bow, ASIDE)?.isDrawing).toBe(false);
    expect(step(bow, ON_STRING)?.isDrawing).toBe(true);
  });

  it('does nothing with the trigger away from the string or in the hand of the bow', () => {
    const bow = new BowHands();
    step(bow, ASIDE);
    bow.press('right');
    expect(bow.release('right')).toBeNull();
    bow.press('left');
    expect(step(bow, ON_STRING)?.isDrawing).toBe(false);
  });

  it('passes the bow to the other hand, but not while drawing', () => {
    const bow = new BowHands();
    bow.swap('left');
    expect(bow.bowHand).toBe('left');
    bow.swap('right');
    expect(bow.bowHand).toBe('right');
    bow.press('left');
    expect(step(bow, { left: ON_STRING.right, right: ON_STRING.left })).toMatchObject({ isDrawing: true, isMirrored: true });
    bow.swap('left');
    expect(bow.bowHand).toBe('right');
  });

  it('lights the arrow in the bowl once, and spends it', () => {
    const bow = new BowHands();
    step(bow, ASIDE);
    expect(bow.isInBowl(BOWL)).toBe(false);
    step(bow, held(BOWL));
    expect(bow.isInBowl(BOWL)).toBe(true);
    bow.light();
    expect(bow.isInBowl(BOWL)).toBe(false);
    expect(step(bow, ASIDE)?.isCharged).toBe(true);
    bow.spend();
    expect(step(bow, ASIDE)?.isCharged).toBe(false);
  });

  it('drops the draw when a controller turns off', () => {
    const bow = new BowHands();
    bow.press('right');
    step(bow, ON_STRING);
    expect(step(bow, { ...ON_STRING, right: null })).toBeNull();
    expect(bow.release('right')).toBeNull();
  });
});
