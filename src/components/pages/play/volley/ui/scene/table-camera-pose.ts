import type { TableCameraPose } from './pong-vr-model.types';

/** Seat of the flat-screen camera. A narrow screen sits higher and further back, so the whole table fits. */
export function tableCameraPose(width: number, height: number): TableCameraPose {
  const aspect = height > 0 ? width / height : 1.8;
  return aspect < 1.35
    ? { y: 1.9, z: 0.6, pitchDeg: -48, fovDeg: 70 }
    : { y: 1.65, z: 0.55, pitchDeg: -21, fovDeg: 62 };
}
