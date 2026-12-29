import { minus, turned } from '../snacks/points';
import type { Pose } from './company.types';

/** How a hand is turned around a controller: the back of the left one to -X, the thumb to -Z and the fingers down. */
const LEFT = [-0.5, 0.5, 0.5, 0.5] as const;
const RIGHT = [-0.5, -0.5, -0.5, 0.5] as const;
/** Where a controller is held, from the wrist: a little under the palm. */
const PALM = { x: 0, y: -0.025, z: -0.065 };

/** Headsets tell where the controller is held, and hands are drawn from the wrist. */
export function wristOfGrip({ at, turn }: Pose, side: 'left' | 'right'): Pose {
  const wrist = after(turn, side === 'left' ? LEFT : RIGHT);
  return { at: minus(at, turned(PALM, wrist)), turn: wrist };
}

/** One turn after another. */
const after = ([x, y, z, w]: Pose['turn'], [a, b, c, d]: Pose['turn']): Pose['turn'] => [
  w * a + x * d + y * c - z * b,
  w * b - x * c + y * d + z * a,
  w * c + x * b - y * a + z * d,
  w * d - x * a - y * b - z * c,
];

/** How closed a hand without a controller is, from how far the tip of the middle finger is from the wrist, in metres. */
export function closedBy(reach: number): number {
  return Math.min(1, Math.max(0, (0.16 - reach) / 0.08));
}
