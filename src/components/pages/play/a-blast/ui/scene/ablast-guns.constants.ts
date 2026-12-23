import type { AblastWeaponId } from '../../domain/ablast-weapons.types';

/** Every gun model shares one frame: the barrel runs along this tilted axis. */
export const BARREL_AXIS = { x: 0, y: -0.8944, z: -0.4472 } as const;

/** Pitch that turns an effect pointing to -Z (like the muzzle flash) so it follows the barrel. */
export const BARREL_PITCH_RAD = Math.atan2(BARREL_AXIS.y, -BARREL_AXIS.z);

/** Muzzle of the pulse gun and the point its shots aim at, in hand space. */
export const MUZZLE = { x: 0, y: -0.18, z: -0.12 } as const;
export const AIM = { x: 0, y: -1.9688, z: -1.0144 } as const;

export const HAND_MODEL = 'url(/models/ablast/hand.glb)';

/** `reach`: metres the muzzle sticks out past the pulse gun's. */
export const GUNS: readonly { weapon: AblastWeaponId; model: string; reach: number }[] = [
  { weapon: 'pulse', model: 'url(/models/ablast/gun.glb)', reach: 0 },
  { weapon: 'spread', model: 'url(/models/ablast/gun-spread.glb)', reach: 0.14 },
  { weapon: 'rapid', model: 'url(/models/ablast/gun-rapid.glb)', reach: 0.09 },
  { weapon: 'rail', model: 'url(/models/ablast/gun-rail.glb)', reach: 0.172 },
];
