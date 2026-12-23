import type { NightCityPlan } from '../../../../../shared/scenery/night-city.types';

/** The rooftop of the cover: its city, what its metal reflects and the lights that sweep the sky. */
export const ROOFTOP: NightCityPlan = {
  stage: '/models/blocks/roof.glb',
  sky: { low: '#141233', high: '#04040d', haze: '#4a2470' },
  room: {
    shell: '#0d0c1c',
    panels: [
      { color: '#cfe0ff', power: 4, at: [2, 5.6, 1], size: [4, 0.1, 3] },
      { color: '#00f5d4', power: 5, at: [0, 1.2, -5.7], size: [6, 0.6, 0.1] },
      { color: '#ff2e97', power: 5, at: [0, 2.4, -5.7], size: [6, 0.5, 0.1] },
      { color: '#ff8a2a', power: 3, at: [0, 3.6, -5.7], size: [7, 0.2, 0.1] },
      { color: '#ffd9a0', power: 1.6, at: [-5.7, 0.8, 0], size: [0.1, 1.5, 9] },
      { color: '#9b5de5', power: 2.4, at: [5.7, 1, 0], size: [0.1, 1.2, 9] },
    ],
  },
  lights: [
    { at: [-26, 2, -34], color: '#2f4a7c', length: 60, heading: 0.35, lean: 0.55, swing: 0.45, speed: 0.22 },
    { at: [-12, 0, -46], color: '#2a3e6c', length: 64, heading: -0.5, lean: 0.4, swing: 0.4, speed: 0.17 },
    { at: [15, 1, -44], color: '#2f4a7c', length: 64, heading: 0.5, lean: 0.42, swing: 0.4, speed: 0.19 },
    { at: [30, 2, -32], color: '#40357a', length: 58, heading: -0.35, lean: 0.55, swing: 0.45, speed: 0.24 },
  ],
};

/** Walls of LED bars at both sides of the board. */
export const EQUALIZERS = [
  { x: -4.55, y: 0, z: -7.2, turn: 0.28, width: 2.7, height: 1.9, bars: 11 },
  { x: 4.55, y: 0, z: -7.2, turn: -0.28, width: 2.7, height: 1.9, bars: 11 },
];
