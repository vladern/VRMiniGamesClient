import type { ThreeObject } from '../../../../../../shared/aframe/three.types';

export interface Bone {
  node: ThreeObject;
  /** Where it is at rest. */
  position: ThreeObject;
  quaternion: ThreeObject;
}
