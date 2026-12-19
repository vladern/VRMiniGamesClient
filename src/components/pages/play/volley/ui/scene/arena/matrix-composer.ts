import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

/** Builds transforms for instanced meshes while reusing the same objects. The result changes on the next call. */
export class MatrixComposer {
  private readonly matrix: ThreeObject;
  private readonly quaternion: ThreeObject;
  private readonly euler: ThreeObject;
  private readonly position: ThreeObject;
  private readonly scale: ThreeObject;

  constructor(three: Three) {
    this.matrix = new three.Matrix4();
    this.quaternion = new three.Quaternion();
    this.euler = new three.Euler();
    this.position = new three.Vector3();
    this.scale = new three.Vector3();
  }

  /** `roll` tilts the object sideways after turning it by `yaw`. */
  compose(x: number, y: number, z: number, yaw: number, scale: [number, number, number], roll = 0): ThreeObject {
    this.euler.set(0, yaw, roll, 'YXZ');
    this.quaternion.setFromEuler(this.euler);
    return this.matrix.compose(this.position.set(x, y, z), this.quaternion, this.scale.set(...scale));
  }
}
