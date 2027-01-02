import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';

/* Sizes of the moving pieces. They come from scripts/blender/build_akimbo_guns.py and gun_parts.py. */

/** Metres each slide goes back. */
export const SLIDE_M: Record<AblastWeaponId, number> = { pulse: 0.024, spread: 0.018, rapid: 0.005, rail: 0.009 };
export const TRIGGER_RAD = 0.26;
/** Metres the coil of the rail gun runs along its core. */
export const RAIL_COIL_M = 0.17;
/** The finger inside the guard. */
export const TWIRL_PIVOT = { y: -0.034, z: -0.02 } as const;
/** Moment of the change, from 0 (gun) to 1 (raised deflector), when the hand lets go of one and takes the other. */
export const SHIELD_SWAP = 0.35;
export const GRIP_LEAN_RAD = 0.26;
