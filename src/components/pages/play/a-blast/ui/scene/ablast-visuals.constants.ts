import type { AblastEnemyType } from '../../domain/ablast.types';
import type { EnemyLook } from './ablast-visuals.types';

/** "Neon Orbit" palette, shared by the A-Frame scene, the 2D canvas and the page CSS. */
export const ABLAST_NEON = {
  cyan: '#00f5d4',
  laser: '#38e8ff',
  amber: '#ffb703',
  orange: '#ff7a1a',
  magenta: '#ff2e97',
  violet: '#9b5de5',
  danger: '#ff4d6d',
  space: '#05070f',
} as const;

export const DRONE = 'url(/models/ablast/drone.glb)';
export const BRUTE = 'url(/models/ablast/brute.glb)';
export const WARDEN = 'url(/models/ablast/warden.glb)';
export const HIVE = 'url(/models/ablast/hive.glb)';

export const LOOKS: Record<AblastEnemyType, EnemyLook> = {
  scout: { model: DRONE, scale: 1.35, accent: ABLAST_NEON.amber },
  striker: { model: DRONE, scale: 1.15, accent: ABLAST_NEON.magenta },
  heavy: { model: BRUTE, scale: 1.55, accent: ABLAST_NEON.orange },
  node: { model: DRONE, scale: 0.85, accent: ABLAST_NEON.violet },
  diver: { model: DRONE, scale: 1, accent: ABLAST_NEON.danger },
  brute: { model: BRUTE, scale: 2.5, accent: ABLAST_NEON.orange },
  warden: { model: WARDEN, scale: 2.8, accent: ABLAST_NEON.violet },
  hive: { model: HIVE, scale: 3.1, accent: ABLAST_NEON.magenta },
};
