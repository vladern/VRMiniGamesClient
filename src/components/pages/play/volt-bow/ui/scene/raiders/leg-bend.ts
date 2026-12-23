import { add, cross, dot, length, scale, sub, unit } from '../../../domain/engine/vec';
import type { Vec3 } from '../../../domain/volt-bow.types';

/** A leg is never fully straight, or the knee would jump. */
const MOST = 0.995;

/** Where the knee goes, given both ends of the leg and the way it bends to. A foot out of reach leaves the leg almost straight. */
export function kneeAt(hip: Vec3, ankle: Vec3, thigh: number, shin: number, bendTo: Vec3): Vec3 {
  const way = sub(ankle, hip);
  const long = Math.min(length(way), (thigh + shin) * MOST);
  const down = unit(way);
  const out = unit(sub(bendTo, scale(down, dot(bendTo, down))));
  const share = (thigh * thigh - shin * shin + long * long) / (2 * long);
  return add(hip, add(scale(down, share), scale(out, Math.sqrt(Math.max(0, thigh * thigh - share * share)))));
}

/** The axis of the knee: across the plane where the leg bends. */
export const kneeAxis = (hip: Vec3, ankle: Vec3, bendTo: Vec3): Vec3 => unit(cross(sub(ankle, hip), bendTo));
