import type { NightCityPlan } from '../../../../../shared/scenery/night-city.types';

/** The court on a rooftop: the city around it, what its metal reflects and the lights that sweep the sky. */
export const COURT: NightCityPlan = {
  stage: '/models/volley/court.glb',
  sky: { low: '#0f1636', high: '#03040d', haze: '#3a2668' },
  room: {
    shell: '#0e1122',
    panels: [
      { color: '#ffffff', power: 9, at: [-3.4, 4.6, -4.4], size: [2, 1, 0.1] },
      { color: '#ffffff', power: 9, at: [3.4, 4.6, -4.4], size: [2, 1, 0.1] },
      { color: '#dfeaff', power: 6, at: [0, 5.6, 2], size: [3.4, 0.1, 2] },
      { color: '#00f5d4', power: 5, at: [-5.7, 1, -1], size: [0.1, 0.7, 8] },
      { color: '#ff2e97', power: 5, at: [5.7, 1, -1], size: [0.1, 0.7, 8] },
      { color: '#9b5de5', power: 3, at: [0, 1.4, -5.7], size: [8, 0.7, 0.1] },
    ],
  },
  lights: [
    { at: [-20, 0, -36], color: '#3a588c', length: 60, heading: 0.45, lean: 0.62, swing: 0.4, speed: 0.24 },
    { at: [-9, -2, -44], color: '#33507f', length: 64, heading: -0.55, lean: 0.5, swing: 0.45, speed: 0.19 },
    { at: [9, -2, -44], color: '#33507f', length: 64, heading: 0.55, lean: 0.5, swing: 0.45, speed: 0.21 },
    { at: [20, 0, -36], color: '#3a588c', length: 60, heading: -0.45, lean: 0.62, swing: 0.4, speed: 0.26 },
    { at: [0, -4, -58], color: '#5a3f86', length: 70, heading: 0, lean: 0.25, swing: 0.8, speed: 0.15 },
  ],
};
