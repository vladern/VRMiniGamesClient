import type { BufferGeometry } from 'three';
import { THREE } from './three';

/** Real-size curved screen, in metres. The seat is at the origin, on the floor, looking towards -z. */
export const SCREEN = { width: 10, radius: 16, distance: 9.5, centerY: 1.9 } as const;

export function screenGeometry(aspect: number, segments = 48): BufferGeometry {
  const { width, radius, distance, centerY } = SCREEN;
  const height = width / aspect;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = ((u - 0.5) * width) / radius;
    for (const v of [0, 1]) {
      positions.push(radius * Math.sin(angle), centerY + (v - 0.5) * height, radius - distance - radius * Math.cos(angle));
      uvs.push(u, v);
    }
    if (i < segments) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}
