import { ghostBoxTexture } from './block-textures';
import type { MaterialComponent } from './tetris-aframe.types';

/** Cube of the ghost that shows where the piece will land. */
export const GHOST_BOX: MaterialComponent<{ color: string; opacity: number }> = {
  name: 'vrmg-ghost-box',
  schema: {
    color: { type: 'color', default: '#00f5d4' },
    opacity: { type: 'number', default: 0.78 },
  },
  paint(mesh, data, three) {
    const texture = ghostBoxTexture(three);
    mesh.material = new three.MeshStandardMaterial({
      color: new three.Color(data.color),
      emissive: new three.Color(data.color),
      emissiveIntensity: 1.25,
      map: texture,
      emissiveMap: texture,
      transparent: true,
      opacity: data.opacity,
      depthWrite: false,
    });
  },
};
