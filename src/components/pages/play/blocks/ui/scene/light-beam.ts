import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';

/** A beam of light between a hand and the piece: a white core inside a colored glow. */
export class LightBeam {
  readonly group: ThreeObject;
  private readonly up: ThreeObject;
  private readonly along: ThreeObject;
  private readonly glow: ThreeObject;

  constructor(T: Three, color: string) {
    const rod = new T.CylinderGeometry(1, 1, 1, 8, 1, true);
    const ink = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false };
    this.glow = new T.MeshBasicMaterial({ ...ink, color, opacity: 0.4 });
    const layers: [number, ThreeObject][] = [
      [0.0025, new T.MeshBasicMaterial({ ...ink, color: '#ffffff', opacity: 0.95 })],
      [0.009, this.glow],
    ];
    this.group = new T.Group();
    for (const [radius, material] of layers) {
      const mesh = new T.Mesh(rod, material);
      mesh.scale.set(radius, 1, radius);
      this.group.add(mesh);
    }
    this.up = new T.Vector3(0, 1, 0);
    this.along = new T.Vector3();
  }

  /** `strength` goes from 0 (off) to 1 (holding the piece). */
  draw(from: ThreeObject, to: ThreeObject, strength: number): void {
    this.group.visible = strength > 0;
    if (!this.group.visible) return;
    this.along.copy(to).sub(from);
    const length = this.along.length();
    this.group.position.copy(from).addScaledVector(this.along, 0.5);
    this.group.quaternion.setFromUnitVectors(this.up, this.along.normalize());
    this.group.scale.set(0.35 + strength, length, 0.35 + strength);
    this.glow.opacity = 0.15 + strength * 0.4;
  }
}
