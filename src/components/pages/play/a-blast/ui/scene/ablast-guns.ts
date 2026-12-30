import type { AblastWeaponId } from '../../domain/ablast-weapons.types';
import { BARREL_AXIS, GUNS } from './ablast-guns.constants';

/** Longer guns push the muzzle forward along the same barrel axis, and shorter ones back. */
export function muzzleShift(reach: number): { x: number; y: number; z: number } {
  return { x: 0, y: BARREL_AXIS.y * reach, z: BARREL_AXIS.z * reach };
}

/** The same shift for a weapon, as an A-Frame position. */
export function muzzleShiftAttr(weapon: AblastWeaponId): string {
  const { y, z } = muzzleShift(GUNS.find((gun) => gun.weapon === weapon)?.reach ?? 0);
  return `0 ${y.toFixed(4)} ${z.toFixed(4)}`;
}
