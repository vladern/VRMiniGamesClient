import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import type { ModelRig, RigPart, RigPartKind } from './model-rig.types';

const PART_NAME = /^(petal|gun|rotor|nacelle|ring|flame|muzzle)(?:_|$)/;

/** Finds the moving parts of a model by the names given in Blender, such as `petal_3` or `rotor_-1`. */
export function buildRig(model: ThreeObject): ModelRig {
  const rig: Record<RigPartKind, RigPart[]> = { petal: [], gun: [], rotor: [], nacelle: [], ring: [], flame: [], muzzle: [] };
  model.traverse((node: ThreeObject) => {
    const kind = PART_NAME.exec(node.name ?? '')?.[1] as RigPartKind | undefined;
    if (!kind) return;
    rig[kind].push({
      node,
      restPosition: node.position.clone(),
      restQuaternion: node.quaternion.clone(),
      side: node.name.endsWith('-1') ? -1 : 1,
    });
  });
  return rig;
}

/** Puts a part in its rest pose, turned around its axis and slid along it. */
export function posePart({ node, restPosition, restQuaternion }: RigPart, turnRad: number, slide = 0): void {
  node.position.copy(restPosition);
  node.quaternion.copy(restQuaternion);
  node.rotateY(turnRad);
  if (slide !== 0) node.translateY(slide);
}
