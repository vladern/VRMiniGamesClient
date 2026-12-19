import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

/** Light that adds to what is behind it; black is invisible. */
export function glowMaterial(T: Three, options: object = {}): ThreeObject {
  return new T.MeshBasicMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    ...options,
  });
}
