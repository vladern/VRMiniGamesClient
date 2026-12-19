import type { AblastSector } from './ablast-sectors.types';

export const SECTORS: readonly AblastSector[] = [
  {
    name: 'NEON ORBIT', sky: '/ablast/sky-orbit.jpg', skyYaw: -90, accent: '#00f5d4', fill: '#9fe8ff', prop: null, track: 'orbit',
  },
  {
    name: 'EMBER FOUNDRY', sky: '/ablast/sky-foundry.jpg', skyYaw: -90, accent: '#ff9a3c', fill: '#ffb27a',
    prop: '/models/ablast/asteroid.glb', track: 'foundry',
  },
  {
    name: 'HIVE REEF', sky: '/ablast/sky-hive.jpg', skyYaw: -90, accent: '#ff5fd2', fill: '#c79bff',
    prop: '/models/ablast/hive-pod.glb', track: 'hive',
  },
];

/** Where the distant props float: x, y, z, scale. Always beyond the enemies and off the firing line. */
export const PROP_SPOTS: readonly (readonly [number, number, number, number])[] = [
  [-26, 9, -34, 8],
  [24, 5, -38, 9],
  [-40, -4, -18, 11],
  [42, 12, -14, 10],
  [9, 21, -46, 7],
  [-12, -9, -40, 8],
];
