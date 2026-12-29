import { minus, turned } from '../snacks/points';
import type { Pose } from './company.types';

/** How a hand is turned around a rod: the back of the left one to -X, the thumb to -Z and the fingers down. */
const LEFT = [-0.5, 0.5, 0.5, 0.5] as const;
const RIGHT = [-0.5, -0.5, -0.5, 0.5] as const;
/**
 * But a controller crosses the palm at a slant, from the index finger to the heel of the hand: when it points ahead, so do the
 * fingers. Radians, measured with the model of the controllers of the Quest 3.
 */
const SLANT = (35 * Math.PI) / 180;
/** Where a controller is held, from the left wrist: under the palm, and nearer to the index finger, which is on the trigger. */
const PALM = { x: 0.02, y: -0.036, z: -0.07 };

/** Headsets tell where the controller is held, and hands are drawn from the wrist. */
export function wristOfGrip({ at, turn }: Pose, side: 'left' | 'right'): Pose {
  const isLeft = side === 'left';
  const wrist = after(after(turn, [Math.sin(SLANT / 2), 0, 0, Math.cos(SLANT / 2)]), isLeft ? LEFT : RIGHT);
  return { at: minus(at, turned({ ...PALM, x: isLeft ? PALM.x : -PALM.x }, wrist)), turn: wrist };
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
