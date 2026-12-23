import type { Three, ThreeObject } from '../aframe/three.types';

/** Copies of one shape drawn in a single call. Fill it again every frame: `begin`, one `add` per copy, `end`. */
export class InstancePool {
  readonly mesh: ThreeObject;
  private readonly look: ThreeObject;
  private readonly pose: ThreeObject;
  private readonly tint: ThreeObject;
  private count = 0;

  constructor(T: Three, geometry: ThreeObject, material: ThreeObject, private readonly capacity: number) {
    this.mesh = new T.InstancedMesh(geometry, material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    this.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    this.look = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.look.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('look', this.look);
    this.pose = new T.Object3D();
    this.tint = new T.Color();
    this.end();
  }

  begin(): void {
    this.count = 0;
  }

  /** Position, turn and scale of the next copy; set them on the returned object, then call `push`. */
  get next(): ThreeObject {
    return this.pose;
  }

  push(color: string | number, power = 1, look: readonly number[] = []): void {
    if (this.count >= this.capacity) return;
    this.pose.updateMatrix();
    this.mesh.setMatrixAt(this.count, this.pose.matrix);
    this.mesh.setColorAt(this.count, this.tint.set(color).multiplyScalar(power));
    look.forEach((value, i) => (this.look.array[this.count * 4 + i] = value));
    this.count++;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.look.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
