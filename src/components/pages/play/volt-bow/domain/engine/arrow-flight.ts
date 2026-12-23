import { ARROW_MAX_SPEED, ARROW_MIN_SPEED, GRAVITY } from '../volt-bow.constants';
import type { Vec3 } from '../volt-bow.types';
import { add, scale } from './vec';

/** Speed of an arrow that leaves a string drawn from 0 to 1. */
export function launchSpeed(pull: number): number {
  const drawn = Math.min(1, Math.max(0, pull));
  return ARROW_MIN_SPEED + (ARROW_MAX_SPEED - ARROW_MIN_SPEED) * drawn;
}

/** Where an arrow is after `t` seconds in the air. */
export function flightPoint(from: Vec3, dir: Vec3, speed: number, t: number): Vec3 {
  const at = add(from, scale(dir, speed * t));
  return { ...at, y: at.y - (GRAVITY * t * t) / 2 };
}
