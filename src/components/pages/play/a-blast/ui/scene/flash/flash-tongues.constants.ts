import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import type { FlashLook } from './flash-tongues.types';

export const FLASH_LOOKS: Record<AblastWeaponId, FlashLook> = {
  // A star of plasma.
  pulse: { lastsS: 0.095, jets: 1, jetFanDeg: 0, jetLength: 0.3, jetWidth: 0.11, petals: 7, petalLength: 0.18, petalWidth: 0.06, petalDeg: 48, sparks: 5, glow: 0.2, ring: 0 },
  // A wide blast with one flame per pellet.
  spread: { lastsS: 0.13, jets: 3, jetFanDeg: 34, jetLength: 0.3, jetWidth: 0.14, petals: 8, petalLength: 0.21, petalWidth: 0.08, petalDeg: 58, sparks: 10, glow: 0.28, ring: 0 },
  // Small and short: it fires twelve times per second.
  rapid: { lastsS: 0.06, jets: 1, jetFanDeg: 0, jetLength: 0.2, jetWidth: 0.075, petals: 5, petalLength: 0.13, petalWidth: 0.045, petalDeg: 42, sparks: 3, glow: 0.13, ring: 0 },
  // A long needle of light and a ring.
  rail: { color: '#b58cff', lastsS: 0.18, jets: 1, jetFanDeg: 0, jetLength: 0.75, jetWidth: 0.06, petals: 7, petalLength: 0.14, petalWidth: 0.034, petalDeg: 72, sparks: 6, glow: 0.2, ring: 0.34 },
};
