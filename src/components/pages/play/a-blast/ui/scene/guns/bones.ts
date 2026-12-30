import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { Bone } from './bones.types';

/** `Object3D.clone` leaves the copy hanging from the bones of the original: this gives it its own. */
export function wearOwnBones(three: Three, model: ThreeObject): void {
  model.traverse((node: ThreeObject) => {
    if (!node.isSkinnedMesh) return;
    const { bones, boneInverses } = node.skeleton;
    const own = bones.map((bone: ThreeObject) => model.getObjectByName(bone.name));
    node.bind(new three.Skeleton(own, boneInverses), node.bindMatrix);
    // The pieces leave the sphere of the mesh at rest, and a gun in the hand is always in view.
    node.frustumCulled = false;
  });
}

/** The bones of a model by name. */
export function bonesOf(model: ThreeObject): Map<string, Bone> {
  const bones = new Map<string, Bone>();
  model.traverse((node: ThreeObject) => {
    if (node.isBone) bones.set(node.name, { node, position: node.position.clone(), quaternion: node.quaternion.clone() });
  });
  return bones;
}

/** The skeleton keeps its matrices in a texture of its own. */
export function freeBones(model: ThreeObject): void {
  model.traverse((node: ThreeObject) => {
    if (node.isSkinnedMesh) node.skeleton.dispose();
  });
}
