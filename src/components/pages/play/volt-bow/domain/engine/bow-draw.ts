import type { Vec3 } from '../volt-bow.types';
import { ALIGN_FROM_M, ALIGN_TO_M, FULL_DRAW_M, STRING_REST_M, TO_EYE_M, TURN_S, UNDER_EYE_M } from './bow-draw.constants';
import type { BowDraw, DrawingHands } from './bow-draw.types';
import { along, distance, dot, scale, sub, unit } from './vec';

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** Where the nock goes on the string at rest. */
export const nockAtRest = (rest: Vec3, dir: Vec3): Vec3 => sub(rest, scale(dir, STRING_REST_M));

/** Between two directions; `t` from 0 to 1. */
export const turnTo = (from: Vec3, to: Vec3, t: number): Vec3 => unit(along(from, to, clamp(t)));

/** The bow points where both hands say: from the one on the string to the one on the grip. */
export function drawBow({ rest, hand, eye, heldS, startDir }: DrawingHands): BowDraw {
  const eased = clamp(heldS / TURN_S);
  const reach = Math.max(0, distance(rest, hand) - STRING_REST_M);
  const anchor = { ...eye, y: eye.y - UNDER_EYE_M };
  const share = Math.min(1, TO_EYE_M / Math.max(1e-6, distance(hand, anchor)));
  const held = along(hand, anchor, share * clamp(reach / FULL_DRAW_M));
  const dir = turnTo(startDir, unit(sub(rest, held)), eased);
  const back = sub(hand, nockAtRest(rest, dir));
  const isBehind = dot(back, dir) < 0;
  return { dir, pull: isBehind ? clamp((Math.hypot(back.x, back.y, back.z) * eased) / FULL_DRAW_M) : 0 };
}

/** From 0, the arrow is in the hand, to 1, it lies on the bow. */
export function alignment(toString: number): number {
  return clamp((ALIGN_FROM_M - toString) / (ALIGN_FROM_M - ALIGN_TO_M));
}
