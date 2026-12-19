import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

/** Many copies of one mesh, each with its own pose and color, in a single draw call. Fill it again every frame. */
export class Instances {
  readonly mesh: ThreeObject;
  readonly dummy: ThreeObject;
  private readonly color: ThreeObject;
  private count = 0;

  constructor(
    T: Three,
    geometry: ThreeObject,
    material: ThreeObject,
    private readonly max: number
  ) {
    this.mesh = new T.InstancedMesh(geometry, material, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.dummy = new T.Object3D();
    this.color = new T.Color();
  }

  begin(): void {
    this.count = 0;
  }

  /** Adds a copy with the pose set in `dummy`. `light` dims or brightens its color. */
  push(color: string, light = 1): void {
    if (this.count >= this.max) return;
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(this.count, this.dummy.matrix);
    this.mesh.setColorAt(this.count, this.color.set(color).multiplyScalar(light));
    this.count += 1;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
