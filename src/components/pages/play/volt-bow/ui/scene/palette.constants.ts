import type { ReflectedRoom } from '../../../../../shared/aframe/reflections.types';
import type { RaiderKind } from '../../domain/volt-bow.types';

export const CYAN = '#4df0ff';
export const AMBER = '#ffb43a';
export const RED = '#ff3b4a';
export const PINK = '#ff4fb8';
export const PLASMA = '#ff7a2a';

export const RAIDER_COLOR: Record<RaiderKind, string> = { grunt: AMBER, guard: '#b06bff', brute: '#ff5a3a' };

/** Where the sun is, low over the ruins on the left. The same as in scripts/blender/ruins_kit.py. */
export const SUN_AT = { x: -0.62, y: 0.3, z: -0.5 } as const;

/** What the metal of the robots and the bow reflects: the sun, the golden haze, the pale sky and the green of the ruins. */
export const YARD_ROOM: ReflectedRoom = {
  shell: '#2a2820',
  panels: [
    { color: '#ffb27a', power: 14, at: [-5.6, 1.6, -4.2], size: [0.1, 1.6, 2.4] },
    { color: '#e0a468', power: 1.8, at: [0, 0.4, -5.7], size: [11, 1.8, 0.1] },
    { color: '#8a7450', power: 1.2, at: [5.7, 0.6, 0], size: [0.1, 2, 11] },
    { color: '#a9b4c8', power: 2.4, at: [0, 5.7, 1], size: [9, 0.1, 8] },
    { color: '#7d7a4c', power: 0.8, at: [0, -5.6, 0], size: [11, 0.1, 11] },
    { color: '#e6d8d4', power: 2.2, at: [1, 1.6, 5.7], size: [9, 3, 0.1] },
  ],
};

/** The mist in the pit. */
export const MIST = { low: '#6d6a5c', high: '#d9b98c' };

/** Of the string at rest. */
export const CORD = '#5d5044';
export const CABLE = '#26242c';
