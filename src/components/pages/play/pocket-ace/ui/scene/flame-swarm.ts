import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { flameGeometry } from './flame-geometry';

const MAX_FLAMES = 64;

/** Every engine flame and muzzle flash of the game, drawn in a single call. */
export class FlameSwarm {
  readonly mesh: ThreeObject;
  private readonly matrix: ThreeObject;
  private readonly size: ThreeObject;
  private readonly color: ThreeObject;
  private count = 0;

  constructor(T: Three) {
    this.mesh = new T.InstancedMesh(
      flameGeometry(T),
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }),
      MAX_FLAMES
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.matrix = new T.Matrix4();
    this.size = new T.Vector3();
    this.color = new T.Color();
  }

  begin(): void {
    this.count = 0;
  }

  /** A flame that leaves `anchor` along its Y axis. The anchor's scale is its radius; `length` is in radii. */
  add(anchor: ThreeObject, length: number, color: string): void {
    if (this.count >= MAX_FLAMES) return;
    anchor.updateWorldMatrix(true, false);
    const flicker = 0.85 + Math.random() * 0.3;
    this.matrix.copy(anchor.matrixWorld).scale(this.size.set(1, Math.max(0.1, length * flicker), 1));
    this.mesh.setMatrixAt(this.count, this.matrix);
    this.mesh.setColorAt(this.count, this.color.set(color));
    this.count += 1;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
