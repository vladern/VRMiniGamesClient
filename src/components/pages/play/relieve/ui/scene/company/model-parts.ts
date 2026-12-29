import type { BufferGeometry, Mesh, MeshStandardMaterial, Object3D, Texture } from 'three';
import { THREE } from '../three';

export const partOf = (scene: Object3D, name: string): Mesh<BufferGeometry, MeshStandardMaterial> => scene.getObjectByName(name) as never;

export function pictureOf({ material }: Mesh<BufferGeometry, MeshStandardMaterial>): Texture {
  const picture = material.map!;
  picture.anisotropy = 4;
  return picture;
}

/** The other shape of the model, open or closed, as a way to go for each point. */
export function moving(geometry: BufferGeometry): BufferGeometry {
  const [other] = geometry.morphAttributes.position ?? [];
  geometry.setAttribute('moved', other ?? new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3));
  geometry.morphAttributes = {};
  return geometry;
}
