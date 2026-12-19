import type { MaterialComponent, PaintableMaterial } from './tetris-aframe.types';

/** Keeps the pedestal's own texture and makes it glow a little. */
export const PEDESTAL_LIT: MaterialComponent<{ emissive: string; intensity: number }> = {
  name: 'vrmg-pedestal-lit',
  schema: {
    emissive: { type: 'color', default: '#33587a' },
    intensity: { type: 'number', default: 0.9 },
  },
  paint(mesh, data) {
    if (!mesh.material) return;
    const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as PaintableMaterial[];
    for (const material of materials) {
      material.color?.set('#e2eeff');
      if (material.emissive) {
        material.emissive.set(data.emissive);
        material.emissiveMap = material.map ?? null;
        material.emissiveIntensity = data.intensity;
      }
      if (typeof material.roughness === 'number') material.roughness = 0.34;
      if (typeof material.metalness === 'number') material.metalness = 0.48;
      material.needsUpdate = true;
    }
  },
};
