import { RAIDERS } from '../volt-bow.constants';
import type { Raider, Vec3 } from '../volt-bow.types';
import { add, turned } from './vec';

/** The eye looks a little up (radians) and sits this far from the middle of the ball, in radii. */
const EYE_UP = 0.157;
const EYE_AHEAD = 0.78;

/** Turn of the ball around the vertical: wherever a raider walks, it looks at the player, that stands at the origin. */
export const eyeYaw = ({ pos }: Pick<Raider, 'pos'>): number => Math.atan2(-pos.x, -pos.z);

export function eyeAt({ kind, pos }: Pick<Raider, 'kind' | 'pos'>): Vec3 {
  const { y, r } = RAIDERS[kind].ball;
  const ahead = turned({ x: 0, y: 0, z: Math.cos(EYE_UP) * EYE_AHEAD * r }, eyeYaw({ pos }));
  return add(pos, { ...ahead, y: y + Math.sin(EYE_UP) * EYE_AHEAD * r });
}
