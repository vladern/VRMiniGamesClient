import { dot, normalize, sub } from '../../../domain/engine/vec';
import type { PocketAceState, Vec3 } from '../../../domain/pocket-ace.types';

/** A threat this close to the ship is worth a warning if the player can't see it. */
const REACH_M = 1;
/** Beyond this angle from the gaze it is out of sight in the headset. */
const SIGHT_COS = Math.cos((48 * Math.PI) / 180);

/** The closest bullet or spark that comes for the ship from where the player is not looking. */
export function hiddenThreat({ ship, head, bullets, enemies }: PocketAceState, gaze: Vec3): Vec3 | null {
  let closest = REACH_M;
  let found: Vec3 | null = null;
  const check = (pos: Vec3, vel: Vec3): void => {
    const toShip = sub(ship.pos, pos);
    const gap = Math.hypot(toShip.x, toShip.y, toShip.z);
    if (gap >= closest || dot(toShip, vel) <= 0) return;
    if (dot(normalize(sub(pos, head)), gaze) > SIGHT_COS) return;
    closest = gap;
    found = { ...pos };
  };
  for (const { pos, vel } of bullets) check(pos, vel);
  for (const { kind, pos, vel } of enemies) if (kind === 'spark') check(pos, vel);
  return found;
}
