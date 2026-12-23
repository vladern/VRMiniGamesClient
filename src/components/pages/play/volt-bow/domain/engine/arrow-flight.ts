import { ARROW_MAX_SPEED, ARROW_MIN_SPEED, GRAVITY, MIN_PULL } from '../volt-bow.constants';
import type { Arrow, Vec3 } from '../volt-bow.types';
import { AIR_DRAG, AIR_TURN, ARROW_LENGTH_M, TURN_DRAG } from './arrow-body.constants';
import { FULL_DRAW_M, STRING_REST_M } from './bow-draw.constants';
import { add, cross, length, scale, unit } from './vec';

/** Speed of an arrow that leaves a string drawn from 0 to 1. It grows evenly from the shortest shot. */
export function launchSpeed(pull: number): number {
  const drawn = (Math.min(1, Math.max(MIN_PULL, pull)) - MIN_PULL) / (1 - MIN_PULL);
  return ARROW_MIN_SPEED + (ARROW_MAX_SPEED - ARROW_MIN_SPEED) * drawn;
}

/** Where the tip is when the arrow leaves a string drawn from 0 to 1. `rest` is the point of the bow it lies on. */
export function tipAtLaunch(rest: Vec3, dir: Vec3, pull: number): Vec3 {
  return add(rest, scale(dir, ARROW_LENGTH_M - STRING_REST_M - pull * FULL_DRAW_M));
}

/** Where the tip is after `t` seconds in the air. */
export function flightPoint(from: Vec3, dir: Vec3, speed: number, t: number): Vec3 {
  const reach = (1 - Math.exp(-AIR_DRAG * t)) / AIR_DRAG;
  const at = add(from, scale(dir, speed * reach));
  return { ...at, y: at.y - (GRAVITY / AIR_DRAG) * (t - reach) };
}

/** One step in the air. Returns where the tip gets to; the arrow keeps its place until nothing is found on the way. */
export function flyArrow(arrow: Arrow, dt: number): Vec3 {
  const { vel, dir } = arrow;
  const slow = 1 - AIR_DRAG * dt;
  arrow.vel = { x: vel.x * slow, y: vel.y * slow - GRAVITY * dt, z: vel.z * slow };
  // The tail swings after the tip a little late, so the arrow has weight instead of following a rail.
  const pushed = scale(cross(dir, unit(vel)), AIR_TURN * length(vel) * dt);
  arrow.turn = scale(add(arrow.turn, pushed), 1 - TURN_DRAG * dt);
  arrow.dir = unit(add(dir, scale(cross(arrow.turn, dir), dt)));
  return add(arrow.pos, scale(arrow.vel, dt));
}
