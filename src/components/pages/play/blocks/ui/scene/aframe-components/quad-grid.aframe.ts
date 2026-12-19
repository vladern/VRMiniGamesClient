import { gridTexture } from './block-textures';
import type { MaterialComponent } from './tetris-aframe.types';

interface QuadGridData {
  cols: number;
  rows: number;
  color: string;
  opacity: number;
  intensity: number;
}

/** Glowing grid for the floor and the walls of the well. */
export const QUAD_GRID: MaterialComponent<QuadGridData> = {
  name: 'vrmg-quad-grid',
  schema: {
    cols: { type: 'number', default: 10 },
    rows: { type: 'number', default: 20 },
    color: { type: 'color', default: '#00f5d4' },
    opacity: { type: 'number', default: 0.32 },
    intensity: { type: 'number', default: 0.9 },
  },
  paint(mesh, data, three) {
    const texture = gridTexture(three, data.cols, data.rows);
    mesh.material = new three.MeshStandardMaterial({
      color: new three.Color(data.color),
      emissive: new three.Color(data.color),
      emissiveIntensity: data.intensity,
      map: texture,
      emissiveMap: texture,
      transparent: true,
      opacity: data.opacity,
      roughness: 0.95,
      metalness: 0,
      side: three.DoubleSide,
      depthWrite: false,
    });
  },
};
