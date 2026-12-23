import type { ThreeObject } from '../../../../../shared/aframe/three.types';

/** Repaints the neon parts of a model, which are the ones that glow or are called so, and remembers them for the next color. */
export function paintNeonTrim(model: ThreeObject, color: string): void {
  model?.traverse((node: ThreeObject) => {
    const material = node.material;
    if (!material || !(material.name.startsWith('neon') || material.userData.trim || material.emissive?.getHex())) return;
    material.userData.trim = true;
    material.emissive?.set(color);
    material.color?.set(color);
  });
}
