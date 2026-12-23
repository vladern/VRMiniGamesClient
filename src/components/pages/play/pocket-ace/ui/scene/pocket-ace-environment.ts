import { buildReflections } from '../../../../../shared/aframe/reflections';
import type { ReflectedRoom } from '../../../../../shared/aframe/reflections.types';
import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';

/** Lights of the reflected room: color, brightness, position and size. */
export const DOME_ROOM: ReflectedRoom = {
  shell: '#4a5480',
  panels: [
    { color: '#ffffff', power: 7, at: [0, 5, 0], size: [6, 0.1, 6] },
    { color: '#dfe8ff', power: 4, at: [0, 2.5, 5], size: [5, 2, 0.1] },
    { color: '#dfe8ff', power: 4, at: [0, 2.5, -5], size: [5, 2, 0.1] },
    { color: '#4cc9ff', power: 5, at: [-5, 1, 0], size: [0.1, 3, 4] },
    { color: '#ff6ad5', power: 4, at: [5, 1, 0], size: [0.1, 3, 4] },
  ],
};

/** What the metal of the models reflects. Without it, metal surfaces look black. */
export function buildEnvironment(T: Three, webgl: ThreeObject): ThreeObject {
  return buildReflections(T, webgl, DOME_ROOM);
}
