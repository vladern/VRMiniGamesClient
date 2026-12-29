import type { InstancedMesh, RawShaderMaterial, Texture } from 'three';
import { THREE } from '../three';
import { painted } from './shape-parts';
import { SNACK_FRAGMENT, SNACK_VERTEX } from './snack-shader';

const GLOVE = [0.16, 0.15, 0.2] as const;
const MOST_BALLS = 52;
const MOST_BONES = 48;
/** For a controller, which has no fingers to show. */
const MARK_RADIUS = 0.013;

/** The hands of the viewer, in dark gloves. Only near the snacks: during the film they would be in the way. */
export class ViewerHands {
  readonly group = new THREE.Group();
  private readonly uniforms;
  private readonly material: RawShaderMaterial;
  private readonly balls: InstancedMesh;
  private readonly bones: InstancedMesh;
  private readonly spot = new THREE.Object3D();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(screenLight: Texture) {
    this.uniforms = { screenLight: { value: screenLight }, lamps: { value: 1 }, fade: { value: 1 }, glow: { value: 0.5 } };
    this.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SNACK_VERTEX, fragmentShader: SNACK_FRAGMENT, defines: { MANY: '' }, uniforms: this.uniforms, side: THREE.DoubleSide });
    this.balls = new THREE.InstancedMesh(painted(new THREE.SphereGeometry(1, 12, 8), GLOVE), this.material, MOST_BALLS);
    this.bones = new THREE.InstancedMesh(painted(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), GLOVE), this.material, MOST_BONES);
    for (const mesh of [this.balls, this.bones]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.clear();
  }

  setLight(lamps: number, fade: number): void {
    this.uniforms.lamps.value = lamps;
    this.uniforms.fade.value = fade;
  }

  clear(): void {
    this.balls.count = 0;
    this.bones.count = 0;
  }

  addMark({ x, y, z }: DOMPointReadOnly): void {
    this.addBall(x, y, z, MARK_RADIUS);
    this.balls.instanceMatrix.needsUpdate = true;
  }

  /** False if the headset doesn't know where the fingers are. */
  addHand(frame: XRFrame, hand: XRHand, space: XRReferenceSpace): boolean {
    let last: XRJointPose | null = null;
    let wrist: XRJointPose | null = null;
    for (const [name, joint] of hand) {
      const pose = frame.getJointPose?.(joint, space);
      if (!pose) return false;
      wrist ??= pose;
      const { x, y, z } = pose.transform.position;
      const radius = pose.radius ?? 0.008;
      this.addBall(x, y, z, radius);
      // Every finger starts at the wrist.
      const isFirst = name.endsWith('metacarpal');
      if (name !== 'wrist') this.addBone((isFirst ? wrist : last)!.transform.position, pose.transform.position, radius);
      last = pose;
    }
    this.balls.instanceMatrix.needsUpdate = true;
    this.bones.instanceMatrix.needsUpdate = true;
    return wrist !== null;
  }

  dispose(): void {
    for (const mesh of [this.balls, this.bones]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }

  private addBall(x: number, y: number, z: number, radius: number): void {
    if (this.balls.count >= MOST_BALLS) return;
    const { spot } = this;
    spot.position.set(x, y, z);
    spot.quaternion.identity();
    spot.scale.setScalar(radius);
    spot.updateMatrix();
    this.balls.setMatrixAt(this.balls.count++, spot.matrix);
  }

  private addBone(a: DOMPointReadOnly, b: DOMPointReadOnly, radius: number): void {
    if (this.bones.count >= MOST_BONES) return;
    const { spot, from, to, up } = this;
    from.set(a.x, a.y, a.z);
    to.set(b.x, b.y, b.z);
    const length = from.distanceTo(to);
    if (length < 0.001) return;
    spot.position.copy(from).add(to).multiplyScalar(0.5);
    spot.quaternion.setFromUnitVectors(up, to.sub(from).normalize());
    spot.scale.set(radius, length, radius);
    spot.updateMatrix();
    this.bones.setMatrixAt(this.bones.count++, spot.matrix);
  }
}
