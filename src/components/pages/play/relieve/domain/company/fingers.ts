import { apart, minus } from '../snacks/points';
import type { SnackHold } from '../snacks/snacks.types';
import type { Fingers } from './company.types';
import type { ControllerTouch, HandJoints } from './fingers.types';
import { angleBetween, unit } from './ways';

/** Around a controller that is only held. */
const RESTING: Fingers = [0.5, 0.34, 0.46, 0.5, 0.54];
/** With the index finger and the thumb in the air, nobody is holding on with the rest either: it is a wave. */
const OPEN = [0.1, 0.13, 0.17];
const THUMB = { up: 0, squeezed: 0.9 };
const POINTING = 0.02;
/** What fingers do around each thing of the tray, whatever the controller says. */
const HOLDING: Record<SnackHold, Fingers> = {
  drink: [0.5, 0.42, 0.46, 0.5, 0.54],
  popcorn: [0.3, 0.24, 0.26, 0.3, 0.34],
  handful: [0.72, 0.56, 0.6, 0.72, 0.8],
};
/** Radians that the joints of a finger turn in all, from straight to a fist. */
const FIST = 3.9;
/** Metres from the tip of the thumb to the knuckle of the little finger, when it is out and when it lies across the palm. */
const THUMB_REACH = { out: 0.125, across: 0.045 };

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
const within = (value: number): number => Math.min(1, Math.max(0, value));

export const fingersHolding = (thing: SnackHold): Fingers => HOLDING[thing];

/** Fingers that lift from a button point or go up, and the others follow the grip. */
export function fingersOfController({ trigger, squeeze, hasIndex, hasThumb }: ControllerTouch): Fingers {
  const [thumb, index, ...rest] = RESTING;
  const isOpen = hasIndex === false && hasThumb === false;
  const [middle, ring, little] = rest.map((bend, i) => mix(isOpen ? OPEN[i] : bend, 1, squeeze));
  return [
    hasThumb === false ? THUMB.up : mix(thumb, THUMB.squeezed, squeeze),
    hasIndex === false && trigger === 0 ? POINTING : mix(index, 1, trigger),
    middle,
    ring,
    little,
  ];
}

export function fingersOfHand({ fingers, thumbTip }: HandJoints): Fingers {
  const [index, middle, ring, little] = fingers.map((joints) => {
    const ways = joints.slice(1).map((joint, i) => unit(minus(joint, joints[i])));
    return within(ways.slice(1).reduce((sum, way, i) => sum + angleBetween(ways[i], way), 0) / FIST);
  });
  const reach = apart(thumbTip, fingers[3][1]);
  return [within((THUMB_REACH.out - reach) / (THUMB_REACH.out - THUMB_REACH.across)), index, middle, ring, little];
}

/** For older versions, which only know how closed a hand is. */
export const gripOf = ([, , middle, ring, little]: Fingers): number => (middle + ring + little) / 3;

/** And from them. */
export const fingersOfGrip = (grip: number): Fingers => [grip * 0.9, grip, grip, grip, grip];
