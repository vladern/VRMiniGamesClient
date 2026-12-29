import type { BufferGeometry } from 'three';
import type { ScreenShape } from '../../domain/room/screen-shape.types';
import { THREE } from './three';

const SEGMENTS = 48;

/** The curved screen, facing the seats. */
export function screenGeometry({ width, height, radius, x, centerY, z }: ScreenShape): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    const angle = ((u - 0.5) * width) / radius;
    for (const v of [0, 1]) {
      positions.push(x + radius * Math.sin(angle), centerY + (v - 0.5) * height, z + radius - radius * Math.cos(angle));
      uvs.push(u, v);
    }
    if (i < SEGMENTS) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}
