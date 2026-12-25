import { OUT_OF_SIGHT_Y } from '../volt-bow.constants';
import type { Vec3, VoltBowState } from '../volt-bow.types';
import type { DrawnBow } from './landing.types';
import { flightPoint, launchSpeed, tipAtLaunch } from './arrow-flight';
import { arrowTarget } from './arrow-target';

const STEP_S = 1 / 30;

/** Where an arrow shot now would hit, if nothing moved. */
export function landing({ rest, forward: dir, pull }: DrawnBow, state: VoltBowState): Vec3 {
  const speed = launchSpeed(pull);
  const tip = tipAtLaunch(rest, dir, pull);
  let from = tip;
  for (let t = STEP_S; from.y > OUT_OF_SIGHT_Y; t += STEP_S) {
    const to = flightPoint(tip, dir, speed, t);
    const hit = arrowTarget(from, to, state);
    if (hit) return hit.at;
    from = to;
  }
  return from;
}
