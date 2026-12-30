import type { AframeScene, XrFrame, XrInputSource } from '../aframe/aframe.types';
import type { Three } from '../aframe/three.types';
import type { Ray } from './portals.types';

/** Where each hand points in the world. A hand that the headset can't see is left out. */
export function handRays(T: Three, scene: AframeScene, frame: XrFrame | undefined, sources: readonly XrInputSource[]): { source: XrInputSource; ray: Ray }[] {
  const floor = scene.renderer?.xr?.getReferenceSpace?.();
  // The headset moves the holder of the camera, and the games move what holds that.
  const rig = scene.camera?.parent?.parent;
  if (!floor || !frame?.getPose || !rig) return [];
  const hands: { source: XrInputSource; ray: Ray }[] = [];
  for (const source of sources) {
    const matrix = source.targetRaySpace && frame.getPose(source.targetRaySpace, floor)?.transform.matrix;
    if (!matrix) continue;
    const place = new T.Matrix4().fromArray(matrix).premultiply(rig.matrixWorld);
    const origin = new T.Vector3().setFromMatrixPosition(place);
    const direction = new T.Vector3(0, 0, -1).transformDirection(place);
    hands.push({ source, ray: { origin, direction } });
  }
  return hands;
}
