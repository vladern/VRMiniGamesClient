import type { ReflectedRoom } from '../../../../../shared/aframe/reflections.types';
import type { RaiderKind } from '../../domain/volt-bow.types';

export const CYAN = '#4df0ff';
export const AMBER = '#ffb43a';
export const RED = '#ff3b4a';
export const PINK = '#ff4fb8';
export const PLASMA = '#ff7a2a';

export const RAIDER_COLOR: Record<RaiderKind, string> = { grunt: AMBER, guard: '#b06bff', brute: '#ff5a3a' };

/** Where the sun is, low over the city on the left. The same as in scripts/blender/build_bow_yard.py. */
export const SUN_AT = { x: -0.62, y: 0.4, z: -0.5 } as const;

/** What the metal of the robots and the bow reflects: the sun, the pink horizon, the blue sky and the light concrete. */
export const YARD_ROOM: ReflectedRoom = {
  shell: '#23243c',
  panels: [
    { color: '#ffb27a', power: 14, at: [-5.6, 1.6, -4.2], size: [0.1, 1.6, 2.4] },
    { color: '#c0626a', power: 1.6, at: [0, 0.4, -5.7], size: [11, 1.8, 0.1] },
    { color: '#8d5a72', power: 1.2, at: [5.7, 0.6, 0], size: [0.1, 2, 11] },
    { color: '#93a7e0', power: 2.4, at: [0, 5.7, 1], size: [9, 0.1, 8] },
    { color: '#cbb8a4', power: 0.8, at: [0, -5.6, 0], size: [11, 0.1, 11] },
    { color: '#e6d8d4', power: 2.2, at: [1, 1.6, 5.7], size: [9, 3, 0.1] },
  ],
};

/** The mist that hides the feet of the city. */
export const MIST = { low: '#3a2238', high: '#a85f58' };

/** Of the string at rest. */
export const CORD = '#5d5044';
export const CABLE = '#26242c';
