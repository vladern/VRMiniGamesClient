import type { AblastWeaponId } from '../../domain/ablast-weapons.types';

/** Every gun model shares one frame: the barrel runs along this tilted axis. */
export const BARREL_AXIS = { x: 0, y: -0.8944, z: -0.4472 } as const;

/** Pitch that turns an effect pointing to -Z (like the muzzle flash) so it follows the barrel. */
export const BARREL_PITCH_RAD = Math.atan2(BARREL_AXIS.y, -BARREL_AXIS.z);

/** Where the shots of a gun with no `reach` start and the point they aim at, in hand space. */
export const MUZZLE = { x: 0, y: -0.18, z: -0.12 } as const;
export const AIM = { x: 0, y: -1.9688, z: -1.0144 } as const;

export const HAND_MODEL = '/models/ablast/hand.glb';
export const SHIELD_MODEL = '/models/ablast/shield-grip.glb';

/** `reach`: metres from MUZZLE to the tip of the barrel. */
export const GUNS: readonly { weapon: AblastWeaponId; model: string; reach: number }[] = [
  { weapon: 'pulse', model: '/models/ablast/gun-pulse.glb', reach: -0.0555 },
  { weapon: 'spread', model: '/models/ablast/gun-spread.glb', reach: -0.0035 },
  { weapon: 'rapid', model: '/models/ablast/gun-rapid.glb', reach: 0.0515 },
  { weapon: 'rail', model: '/models/ablast/gun-rail.glb', reach: 0.1165 },
];
