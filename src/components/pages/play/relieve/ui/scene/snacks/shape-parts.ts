import type { BufferGeometry } from 'three';
import { THREE } from '../three';
import type { Colour } from './shape-parts.types';

/** The same colour all over, in linear light. */
export function painted(geometry: BufferGeometry, [r, g, b]: Colour): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([r, g, b], i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.deleteAttribute('uv');
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

/** The wall of a paper cup, open at the top, in stripes. */
export function striped(bottom: number, top: number, from: number, to: number, stripes: number, colours: readonly Colour[]): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const angle = (Math.PI * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const strip = new THREE.CylinderGeometry(top, bottom, to - from, 3, 1, true, i * angle, angle).translate(0, (from + to) / 2, 0);
    parts.push(painted(strip, colours[i % colours.length]));
  }
  return joined(parts);
}

export function joined(parts: readonly BufferGeometry[]): BufferGeometry {
  const whole = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arrays = parts.map((part) => part.getAttribute(name).array as Float32Array);
    const all = new Float32Array(arrays.reduce((sum, { length }) => sum + length, 0));
    let at = 0;
    for (const array of arrays) {
      all.set(array, at);
      at += array.length;
    }
    whole.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  for (const part of parts) part.dispose();
  return whole;
}
