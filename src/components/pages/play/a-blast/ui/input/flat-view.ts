import type { Vec3 } from '../../domain/ablast.types';
import type { AimRay, ScreenPoint } from './aim.types';
import type { FlatView } from './flat-view.types';

/** A point of the arena as seen from `eye` with the view turned: right, up and ahead, in meters. */
export function toView({ x, y, z }: Vec3, eye: Vec3, turn: number): { right: number; up: number; ahead: number } {
  const dx = x - eye.x;
  const dz = z - eye.z;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  return { right: dx * cos + dz * sin, up: y - eye.y, ahead: dx * sin - dz * cos };
}

/** Turns a move as the player sees it into one of the arena. */
export function fromView(right: number, back: number, turn: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  return { x: right * cos - back * sin, z: right * sin + back * cos };
}

/** Line of fire through a point of the screen. */
export function rayThrough({ x, y }: ScreenPoint, view: FlatView, turn: number): AimRay {
  const right = (x / 50 - 1) * view.halfWidth;
  const up = ((view.horizon - y) / 50) * view.halfHeight;
  const ahead = fromView(right, -1, turn);
  return { origin: view.eye, dir: { x: ahead.x, y: up, z: ahead.z } };
}

/** Where a point of the arena is on the screen, or null when it is behind. */
export function onScreen(point: Vec3, view: FlatView, turn: number): ScreenPoint | null {
  const { right, up, ahead } = toView(point, view.eye, turn);
  if (ahead < 0.1) return null;
  return { x: 50 + (right / ahead / view.halfWidth) * 50, y: view.horizon - (up / ahead / view.halfHeight) * 50 };
}
