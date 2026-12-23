import type { ReflectedRoom } from '../../../../../shared/aframe/reflections.types';
import type { SearchLight } from '../../../../../shared/scenery/search-lights.types';
import type { RaiderKind } from '../../domain/volt-bow.types';

export const CYAN = '#4df0ff';
export const AMBER = '#ffb43a';
export const RED = '#ff3b4a';
export const PINK = '#ff4fb8';
export const PLASMA = '#ff7a2a';

export const RAIDER_COLOR: Record<RaiderKind, string> = { gacha: AMBER, guard: '#b06bff', brute: '#ff5a3a' };

/** What the metal of the robots, the bow and the street reflects. */
export const STREET_ROOM: ReflectedRoom = {
  shell: '#141430',
  panels: [
    { color: '#cfe0ff', power: 4, at: [2, 5.6, 1], size: [4, 0.1, 3] },
    { color: '#00f5d4', power: 5, at: [-5.7, 1, 0], size: [0.1, 1, 8] },
    { color: '#ff2e97', power: 5, at: [5.7, 2, 0], size: [0.1, 1, 8] },
    { color: '#ffb35a', power: 3, at: [0, 0.5, -5.7], size: [8, 1.6, 0.1] },
    { color: '#ffd9a0', power: 2, at: [0, 2, 5.7], size: [8, 2, 0.1] },
  ],
};

export const SKY = { low: '#1b1440', high: '#05040f', haze: '#5a2468' };
/** The mist that hides the feet of the city. */
export const MIST = { low: '#150d2b', high: '#432259' };

export const BEAMS: readonly SearchLight[] = [
  { at: [-26, 2, -34], color: '#2f4a7c', length: 60, heading: 0.35, lean: 0.55, swing: 0.45, speed: 0.22 },
  { at: [15, 1, -44], color: '#2f4a7c', length: 64, heading: 0.5, lean: 0.42, swing: 0.4, speed: 0.19 },
  { at: [30, 2, -32], color: '#40357a', length: 58, heading: -0.35, lean: 0.55, swing: 0.45, speed: 0.24 },
];
