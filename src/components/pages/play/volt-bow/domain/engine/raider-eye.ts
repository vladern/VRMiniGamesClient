import { RAIDERS } from '../volt-bow.constants';
import type { Vec3, Watcher } from '../volt-bow.types';
import { GATE } from '../yard.constants';
import { add, turned } from './vec';

/** The head with the cannon turns to the gate only for its shot: until then, the eye is in sight. */
const SWING_S = 0.55;

/** Where the eye looks, around the vertical: at the player, that stands at the origin, as far as the neck lets it. */
export function eyeYaw({ kind, pos, yaw, isAttacking, blowS }: Watcher): number {
  const { neck, cannon } = RAIDERS[kind];
  const from = neck ? neckAt(pos, yaw, neck.z) : pos;
  const toPlayer = Math.atan2(-from.x, -from.z);
  if (cannon && isAttacking) {
    const away = Math.min(blowS, cannon.chargeS - blowS) / SWING_S;
    return toPlayer + between(toPlayer, Math.atan2(GATE.x - pos.x, GATE.z - pos.z)) * soft(1 - away);
  }
  if (!neck) return toPlayer;
  const turn = between(yaw, toPlayer);
  return yaw + Math.min(neck.most, Math.max(-neck.most, turn));
}

export function eyeAt(raider: Watcher): Vec3 {
  const { eye, neck } = RAIDERS[raider.kind];
  const from = neckAt(raider.pos, raider.yaw, neck?.z ?? 0);
  return add(from, turned({ x: 0, y: eye.y, z: eye.out }, eyeYaw(raider)));
}

/** The short way from one angle to another. */
const between = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function soft(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
}

const neckAt = (pos: Vec3, yaw: number, z: number): Vec3 => add(pos, turned({ x: 0, y: 0, z }, yaw));
