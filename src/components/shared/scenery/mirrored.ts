import type { ThreeObject } from '../aframe/three.types';

/**
 * The same model upside down under the floor. A half transparent wet floor at the height 0 then looks like it reflects
 * everything, for the price of drawing it twice and without a second camera. Parts named `floor` are left out.
 */
export function mirrored(model: ThreeObject): ThreeObject {
  const copy = model.clone(true);
  const floors: ThreeObject[] = [];
  copy.traverse((node: ThreeObject) => {
    if (node.name.startsWith('floor')) floors.push(node);
  });
  for (const floor of floors) floor.removeFromParent();
  copy.scale.y *= -1;
  return copy;
}
