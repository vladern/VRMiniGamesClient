import type { Three, ThreeObject } from '../aframe/three.types';

/** What a dull surface still gets from the sky around it, that the simple material leaves out. */
const SKY_SHEEN = 0.018;

/** Swaps the physical materials of a painted model without textures for simple ones: it looks almost the same and costs much less. */
export function matte(T: Three, model: ThreeObject): void {
  const swaps = new Map<ThreeObject, ThreeObject>();
  model.traverse((node: ThreeObject) => {
    if (!node.isMesh) return;
    const old = node.material;
    if (!swaps.has(old)) {
      const { name, color, emissive } = old;
      swaps.set(old, new T.MeshLambertMaterial({ name, color: color.clone().addScalar(SKY_SHEEN), emissive }));
      old.dispose();
    }
    node.material = swaps.get(old);
  });
}
