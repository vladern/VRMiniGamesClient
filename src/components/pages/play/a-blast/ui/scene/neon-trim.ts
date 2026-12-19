import type { ThreeObject } from '../../../../../shared/aframe/three.types';

/** Repaints the neon parts of a model, which are the ones that glow, and remembers them for the next color. */
export function paintNeonTrim(model: ThreeObject, color: string): void {
  model?.traverse((node: ThreeObject) => {
    const material = node.material;
    if (!material?.emissive || (material.userData.trim !== true && material.emissive.getHex() === 0)) return;
    material.userData.trim = true;
    material.emissive.set(color);
    material.color?.set(color);
  });
}
