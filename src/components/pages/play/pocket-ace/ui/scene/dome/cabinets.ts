import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { SCREEN_COLORS } from './cabinets.constants';
import { mergeBoxes } from './merge-boxes';
import type { ColorBox } from './merge-boxes.types';

const COUNT = 8;
/** Dark enough to never compete with the bullets. */
const LIGHT = 0.22;
/** Free space in front, behind the text and the fight, in radians. */
const FRONT_GAP = 1.5;

const SIDE = '#161b3d';
const BODY = '#0d1130';

/** One arcade machine one unit tall, with its front at +Z. White parts take the color of each copy. */
const CABINET: readonly ColorBox[] = [
  { size: [0.46, 0.4, 0.36], at: [0, 0.2, 0], color: BODY },
  { size: [0.46, 0.42, 0.22], at: [0, 0.6, -0.07], color: BODY },
  { size: [0.46, 0.14, 0.34], at: [0, 0.9, -0.01], color: BODY },
  { size: [0.03, 0.98, 0.38], at: [-0.245, 0.49, 0], color: SIDE },
  { size: [0.03, 0.98, 0.38], at: [0.245, 0.49, 0], color: SIDE },
  { size: [0.006, 0.98, 0.006], at: [-0.245, 0.49, 0.19], color: '#ffffff' },
  { size: [0.006, 0.98, 0.006], at: [0.245, 0.49, 0.19], color: '#ffffff' },
  { size: [0.38, 0.1, 0.01], at: [0, 0.9, 0.165], color: '#ffffff' },
  { size: [0.36, 0.3, 0.01], at: [0, 0.62, 0.045], color: '#5a6aa8' },
  { size: [0.46, 0.04, 0.2], at: [0, 0.42, 0.14], color: SIDE, tilt: 0.25 },
  { size: [0.02, 0.07, 0.02], at: [-0.1, 0.47, 0.15], color: '#ffffff' },
  { size: [0.035, 0.015, 0.035], at: [0.04, 0.45, 0.16], color: '#ffffff' },
  { size: [0.035, 0.015, 0.035], at: [0.11, 0.45, 0.16], color: '#ffffff' },
];

/** Giant arcade machines that stand around the dome, out in the dark. */
export function buildCabinets(T: Three): ThreeObject {
  const machines = new T.InstancedMesh(mergeBoxes(T, CABINET), new T.MeshBasicMaterial({ vertexColors: true }), COUNT);
  const pose = new T.Object3D();
  const color = new T.Color();
  for (let i = 0; i < COUNT; i++) {
    const turn = FRONT_GAP / 2 + 0.2 + (i / (COUNT - 1)) * (Math.PI * 2 - FRONT_GAP - 0.4);
    pose.position.set(Math.sin(turn) * 7.5, -2.2, -Math.cos(turn) * 7.5);
    pose.lookAt(0, -2.2, 0);
    pose.scale.setScalar(6 + ((i * 7) % 4) * 0.7);
    pose.updateMatrix();
    machines.setMatrixAt(i, pose.matrix);
    machines.setColorAt(i, color.set(SCREEN_COLORS[i % SCREEN_COLORS.length]).multiplyScalar(LIGHT));
  }
  return machines;
}
