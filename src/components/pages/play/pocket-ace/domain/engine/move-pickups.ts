import { PICKUP_COLLECT_R, PICKUP_LIFE_S, PICKUP_MAGNET_R, PICKUP_STOP_R } from '../pocket-ace.constants';
import type { PocketAceState, Vec3 } from '../pocket-ace.types';
import { add, copy, distance, normalize, scale, sub } from './vec';

/** Moves the charges and returns where each one collected in this step was. */
export function movePickups(s: PocketAceState, dt: number): Vec3[] {
  const collected: Vec3[] = [];
  s.pickups = s.pickups.filter((pickup) => {
    pickup.ageS += dt;
    const toShip = sub(s.ship.pos, pickup.pos);
    const gap = distance(pickup.pos, s.ship.pos);
    // Close to the ship it is pulled in; otherwise it drifts slowly towards the player, but never into the face.
    const float = distance(pickup.pos, s.head) > PICKUP_STOP_R ? 0.15 : 0;
    const drift = gap < PICKUP_MAGNET_R ? scale(normalize(toShip), 1.5) : scale(normalize(sub(s.head, pickup.pos)), float);
    pickup.pos = add(pickup.pos, scale(drift, dt));
    if (gap >= PICKUP_COLLECT_R) return pickup.ageS < PICKUP_LIFE_S;
    collected.push(copy(pickup.pos));
    return false;
  });
  return collected;
}
