import type { Vector3 } from 'three';
import { THREE } from '../three';

const RADIUS = 0.0016;

/** A thin beam from the hand to the panel, with a dot where it touches. */
export class PointerBeam {
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshBasicMaterial({ color: 0xf4f5f9, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
  private readonly dotMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false });
  private readonly beam = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS * 1.6, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), this.material);
  private readonly dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), this.dotMaterial);

  constructor() {
    this.beam.renderOrder = 11;
    this.dot.renderOrder = 12;
    this.group.add(this.beam, this.dot);
    this.group.visible = false;
  }

  aim(from: Vector3, to: Vector3): void {
    this.group.visible = true;
    this.beam.position.copy(from);
    this.beam.lookAt(to);
    this.beam.scale.set(1, 1, from.distanceTo(to));
    this.dot.position.copy(to);
  }

  dispose(): void {
    this.beam.geometry.dispose();
    this.dot.geometry.dispose();
    this.material.dispose();
    this.dotMaterial.dispose();
  }
}
