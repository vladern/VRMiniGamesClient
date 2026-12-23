import { BLOW_EVERY_S, RAIDERS } from '../volt-bow.constants';
import type { RaiderKind, Vec3, Watcher } from '../volt-bow.types';
import { GATE } from '../yard.constants';
import { eyeYaw } from './raider-eye';
import { add, turned } from './vec';

/** Meters before the gate where a raider stops to hit it. */
export const stopsAt = (kind: RaiderKind): number => RAIDERS[kind].cannon?.rangeM ?? 0;

export const firstBlowS = (kind: RaiderKind): number => RAIDERS[kind].cannon?.chargeS ?? BLOW_EVERY_S * 0.6;

/** How far the cannon has charged, from 0 to 1. Null when the raider has no cannon or still walks. */
export function chargeOf({ kind, isAttacking, blowS }: Pick<Watcher, 'kind' | 'isAttacking' | 'blowS'>): number | null {
  const { cannon } = RAIDERS[kind];
  return cannon && isAttacking ? Math.min(1, Math.max(0, 1 - blowS / cannon.chargeS)) : null;
}

export function muzzleAt(raider: Watcher): Vec3 {
  return add(raider.pos, turned(RAIDERS[raider.kind].cannon!.muzzle, eyeYaw(raider)));
}

/** Where its shots hit the doors. */
export const GATE_MARK: Vec3 = { x: GATE.x - 0.05, y: GATE.y, z: GATE.z };
