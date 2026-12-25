import { GRAVITY, LOOSE_S } from '../volt-bow.constants';
import type { Arrow, LooseArrow, StuckArrow, Vec3 } from '../volt-bow.types';
import { ARROW_LENGTH_M, BOUNCE } from './arrow-body.constants';
import { groundY } from './ground';
import { add, cross, dot, length, scale, unit } from './vec';

const HALF_M = ARROW_LENGTH_M / 2;
/** Under these speeds, in m/s and radians per second, it lies still. */
const STILL = 0.35;
const FLOOR_BOUNCE = 0.3;
const FLOOR_GRIP = 0.55;
/** Half of the shaft. */
const THICK_M = 0.012;

/** An arrow that hit something hard: it bounces off and tumbles. `normal` points out of what it hit. */
export function bounceOff({ id, vel, dir }: Arrow, at: Vec3, normal: Vec3): LooseArrow {
  const into = dot(vel, normal);
  const back = scale(add(vel, scale(normal, -2 * into)), BOUNCE);
  // The tip stops and the tail goes on: that is what makes it turn.
  const turn = scale(cross(dir, unit(vel)), 4);
  const kick = scale(cross(normal, dir), -0.25 * length(vel));
  const wobble = { x: Math.sin(id * 7.3) * 2, y: Math.cos(id * 3.1) * 3, z: Math.sin(id * 5.7) * 2 };
  const pos = add(add(at, scale(dir, -HALF_M)), scale(normal, 0.03));
  return { id, pos, vel: back, dir, turn: add(add(turn, kick), wobble), leftS: LOOSE_S };
}

/** An arrow that lost what it was stuck in. `at` is where its tip is. */
export function comeLoose({ id, dir }: StuckArrow, at: Vec3): LooseArrow {
  const turn = { x: Math.sin(id * 7.3) * 2, y: Math.cos(id * 3.1), z: Math.sin(id * 5.7) * 2 };
  return { id, pos: add(at, scale(dir, -HALF_M)), vel: { x: 0, y: 0, z: 0 }, dir, turn, leftS: LOOSE_S };
}

/** One step of an arrow that nobody shoots anymore: it falls, hits the ground and ends up lying on it. */
export function tumble(arrow: LooseArrow, dt: number): void {
  arrow.leftS -= dt;
  const floorY = groundY(arrow.pos) + THICK_M;
  const isStill = length(arrow.vel) < STILL && Math.abs(arrow.dir.y) < 0.02 && arrow.pos.y < floorY + 0.02;
  if (isStill) return;
  arrow.vel.y -= GRAVITY * dt;
  arrow.pos = add(arrow.pos, scale(arrow.vel, dt));
  arrow.dir = unit(add(arrow.dir, scale(cross(arrow.turn, arrow.dir), dt)));
  const low = arrow.pos.y - Math.abs(arrow.dir.y) * HALF_M;
  if (low >= floorY) return;
  arrow.pos.y += floorY - low;
  // The end that touches is held back, so the other one comes down.
  const touching = scale(arrow.dir, arrow.dir.y > 0 ? -HALF_M : HALF_M);
  const push = Math.max(0, -arrow.vel.y);
  arrow.turn = add(scale(arrow.turn, 1 - FLOOR_GRIP * 0.5), scale(cross(touching, { x: 0, y: push, z: 0 }), 5));
  arrow.vel = { x: arrow.vel.x * FLOOR_GRIP, y: push > 0.6 ? push * FLOOR_BOUNCE : 0, z: arrow.vel.z * FLOOR_GRIP };
  if (Math.abs(arrow.dir.y) < 0.06 && push < 0.6) {
    arrow.dir = unit({ ...arrow.dir, y: 0 });
    arrow.turn = { x: 0, y: arrow.turn.y * 0.5, z: 0 };
  }
}
