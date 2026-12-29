import type { BufferGeometry } from 'three';
import { painted } from '../snacks/shape-parts';
import type { Colour } from '../snacks/shape-parts.types';
import { THREE } from '../three';

export function ball(sizes: Colour, at: Colour, colour: Colour, faces = 24): BufferGeometry {
  return painted(new THREE.SphereGeometry(1, faces, Math.round(faces * 0.7)).scale(...sizes).translate(...at), colour);
}
