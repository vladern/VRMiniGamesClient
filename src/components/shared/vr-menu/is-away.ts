import type { Point } from './card-follow.types';

/** Past this the card is out of a headset's view. A glance to the side is less. */
const AWAY_COS = Math.cos((60 * Math.PI) / 180);
/** Looking at the floor or the ceiling, the head has no clear side. */
const FLAT_MIN = 0.3;

/** True when the card is out of the view of a head that points at `look`. */
export function isAway(head: Point, look: Point, card: Point): boolean {
  const flat = Math.hypot(look.x, look.z);
  const x = card.x - head.x;
  const z = card.z - head.z;
  const away = Math.hypot(x, z);
  if (flat < FLAT_MIN || away === 0) return false;
  return (look.x * x + look.z * z) / (flat * away) < AWAY_COS;
}
