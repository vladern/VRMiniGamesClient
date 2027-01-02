import type { Point } from '../snacks/snacks.types';

/** What a controller knows about the fingers around it. */
export interface ControllerTouch {
  /** How far the trigger is pulled and the grip squeezed, from 0 to 1. */
  trigger: number;
  squeeze: number;
  /** Whether the index finger is on the trigger and the thumb on a button or the stick. Null if the controller can't tell. */
  hasIndex: boolean | null;
  hasThumb: boolean | null;
}

/** The joints of a hand without a controller, as the headset sees them. */
export interface HandJoints {
  /** From the knuckle to the tip, for the index, middle, ring and little fingers. */
  fingers: readonly (readonly Point[])[];
  thumbTip: Point;
}
