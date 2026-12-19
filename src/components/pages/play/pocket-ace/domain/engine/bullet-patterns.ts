import type { Vec3 } from '../pocket-ace.types';
import type { BulletLaunch } from './bullet-patterns.types';
import { add, basis, normalize, rotateAround, scale, sub } from './vec';

/** How much of a ring bullet's speed goes towards the target; the rest spreads it out. */
const RING_FORWARD = 0.85;
const RING_SPREAD = 0.55;

/**
 * A ring of `count` bullets that widens while it travels towards `target`.
 * `spin` turns the whole ring, so consecutive rings leave different gaps. A smaller `spread` keeps it tighter.
 */
export function ring(
  origin: Vec3,
  target: Vec3,
  count: number,
  speed: number,
  spin: number,
  radius: number,
  spread = RING_SPREAD
): BulletLaunch[] {
  const forward = normalize(sub(target, origin));
  const { right, up } = basis(forward);
  return Array.from({ length: count }, (_, i) => {
    const angle = spin + (i * Math.PI * 2) / count;
    const side = add(scale(right, Math.cos(angle)), scale(up, Math.sin(angle)));
    const dir = normalize(add(scale(forward, RING_FORWARD), scale(side, spread)));
    return { pos: { ...origin }, vel: scale(dir, speed), radius };
  });
}

/** `count` bullets aimed at `target`, spread evenly over `spreadRad` radians from side to side. */
export function fan(origin: Vec3, target: Vec3, count: number, spreadRad: number, speed: number, radius: number): BulletLaunch[] {
  const forward = normalize(sub(target, origin));
  const { up } = basis(forward);
  return Array.from({ length: count }, (_, i) => {
    const angle = count > 1 ? -spreadRad / 2 + (i * spreadRad) / (count - 1) : 0;
    return { pos: { ...origin }, vel: scale(rotateAround(forward, up, angle), speed), radius };
  });
}
