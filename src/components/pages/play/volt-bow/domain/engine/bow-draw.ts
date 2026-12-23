import type { Vec3 } from '../volt-bow.types';
import type { BowDraw } from './bow-draw.types';
import { distance, scale, sub, unit } from './vec';

/** From the grip of the bow to its string at rest. */
export const STRING_REST_M = 0.13;
/** How far the string goes back from its rest. Short enough for any arm. */
export const FULL_DRAW_M = 0.46;
/** The free hand takes the string this close to it. */
export const GRAB_M = 0.17;

/** The bow points where both hands say, like a real one: from the hand on the string to the one on the grip. */
export function drawBow(grip: Vec3, stringHand: Vec3): BowDraw {
  const dir = unit(sub(grip, stringHand));
  const back = Math.max(0, distance(grip, stringHand) - STRING_REST_M);
  const drawn = Math.min(FULL_DRAW_M, back);
  const nock = sub(grip, scale(dir, STRING_REST_M + drawn));
  return { pull: drawn / FULL_DRAW_M, dir, nock };
}

/** `forward` is where the bow points while nobody draws it. */
export function canGrabString(grip: Vec3, forward: Vec3, hand: Vec3): boolean {
  return distance(hand, sub(grip, scale(forward, STRING_REST_M))) <= GRAB_M;
}
