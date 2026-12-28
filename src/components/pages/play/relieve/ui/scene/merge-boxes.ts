import type { BufferGeometry } from 'three';
import type { Box } from './merge-boxes.types';
import { THREE } from './three';

/** Joins the boxes in one geometry, with the colour of each in the `tint` attribute, so they cost one draw call. */
export function mergeBoxes(boxes: readonly Box[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const tints: number[] = [];
  const index: number[] = [];
  for (const { size, center, tint } of boxes) {
    const box = new THREE.BoxGeometry(...size).translate(...center);
    const { r, g, b } = new THREE.Color(tint);
    const first = positions.length / 3;
    positions.push(...box.getAttribute('position').array);
    normals.push(...box.getAttribute('normal').array);
    for (let i = positions.length / 3 - first; i > 0; i--) tints.push(r, g, b);
    index.push(...Array.from(box.getIndex()!.array, (vertex) => vertex + first));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3));
  geometry.setIndex(index);
  return geometry;
}
