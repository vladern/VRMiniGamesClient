import { SHIELD_SWAP } from './guns.constants';

/** How open the deflector is, from 0 to 1, once the hand has taken its handle. */
export const shieldOpen = (shield: number): number => Math.max(0, (shield - SHIELD_SWAP) / (1 - SHIELD_SWAP));
