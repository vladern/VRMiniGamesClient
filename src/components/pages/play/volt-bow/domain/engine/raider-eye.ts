import { RAIDERS } from '../volt-bow.constants';
import type { Vec3, Watcher } from '../volt-bow.types';
import { add, turned } from './vec';

/** Where the eye looks, around the vertical: at the player, that stands at the origin, as far as the neck lets it. */
export function eyeYaw({ kind, pos, yaw }: Watcher): number {
  const { neck } = RAIDERS[kind];
  const from = neck ? neckAt(pos, yaw, neck.z) : pos;
  const toPlayer = Math.atan2(-from.x, -from.z);
  if (!neck) return toPlayer;
  const turn = Math.atan2(Math.sin(toPlayer - yaw), Math.cos(toPlayer - yaw));
  return yaw + Math.min(neck.most, Math.max(-neck.most, turn));
}

export function eyeAt(raider: Watcher): Vec3 {
  const { eye, neck } = RAIDERS[raider.kind];
  const from = neckAt(raider.pos, raider.yaw, neck?.z ?? 0);
  return add(from, turned({ x: 0, y: eye.y, z: eye.out }, eyeYaw(raider)));
}

const neckAt = (pos: Vec3, yaw: number, z: number): Vec3 => add(pos, turned({ x: 0, y: 0, z }, yaw));
