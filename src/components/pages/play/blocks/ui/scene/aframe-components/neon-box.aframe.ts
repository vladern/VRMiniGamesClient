import { neonBoxTexture } from './block-textures';
import type { MaterialComponent } from './tetris-aframe.types';

/** Cube locked on the board. */
export const NEON_BOX: MaterialComponent<{ color: string; intensity: number }> = {
  name: 'vrmg-neon-box',
  schema: {
    color: { type: 'color', default: '#00f5d4' },
    intensity: { type: 'number', default: 0.9 },
  },
  paint(mesh, data, three) {
    const texture = neonBoxTexture(three);
    mesh.material = new three.MeshStandardMaterial({
      color: new three.Color(data.color),
      emissive: new three.Color(data.color),
      emissiveIntensity: data.intensity,
      map: texture,
      emissiveMap: texture,
      roughness: 0.25,
      metalness: 0.15,
    });
  },
};
