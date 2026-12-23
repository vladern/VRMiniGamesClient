import { add, distance, scale, sub, unit } from '../../../domain/engine/vec';
import type { Vec3 } from '../../../domain/volt-bow.types';
import type { Swing } from './charm-swing.types';

const GRAVITY = 9.8;
/** Feathers have a lot of air to push: they lose this share of their speed each second, as an exponent. */
const DRAG = 3.2;
/** Longer frames are cut, or the weight would fly away. */
const LONGEST_S = 1 / 30;
/** When the bow jumps this far it is not a move of the hand: the weight goes with it. */
const JUMP_M = 0.6;

export const hangFrom = (knot: Vec3, long: number): Swing => ({ at: { ...knot, y: knot.y - long }, speed: { x: 0, y: 0, z: 0 } });

/** Moves the weight one frame and returns where it hangs to, from its knot. */
export function swing(weight: Swing, knot: Vec3, long: number, dt: number): Vec3 {
  if (distance(weight.at, knot) > JUMP_M) Object.assign(weight, hangFrom(knot, long));
  const step = Math.min(dt, LONGEST_S);
  if (step > 0) {
    const speed = scale(weight.speed, Math.exp(-DRAG * step));
    const free = add(weight.at, scale({ ...speed, y: speed.y - GRAVITY * step }, step));
    const at = add(knot, scale(unit(sub(free, knot)), long));
    weight.speed = scale(sub(at, weight.at), 1 / step);
    weight.at = at;
  }
  return unit(sub(weight.at, knot));
}
