import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BARREL_AXIS } from '../ablast-guns.constants';

/** Loops of silk along the barrel: how far down it, how wide and how crooked. */
const LOOPS = [
  { at: 0.02, radius: 0.046, tilt: 0.5 },
  { at: 0.055, radius: 0.052, tilt: -0.6 },
  { at: 0.09, radius: 0.05, tilt: 0.35 },
  { at: 0.125, radius: 0.048, tilt: -0.4 },
  { at: 0.16, radius: 0.044, tilt: 0.65 },
  { at: 0.195, radius: 0.04, tilt: -0.3 },
];
/** Where the loops start, near the back of the barrel, in the frame of the gun models. */
const START = { x: 0, y: 0.01, z: -0.048 };
/** It starts to come off this long before the end. */
const PEEL_S = 0.5;

/** The web wrapped around a glued gun. */
export class GunCocoon {
  readonly group: ThreeObject;
  private readonly silk: ThreeObject;
  private readonly rings: ThreeObject[];

  constructor(T: Three) {
    this.group = new T.Group();
    this.silk = new T.MeshBasicMaterial({ color: '#eaf8ff', transparent: true });
    const axis = new T.Vector3(BARREL_AXIS.x, BARREL_AXIS.y, BARREL_AXIS.z);
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis);
    this.rings = LOOPS.map(({ at, radius, tilt }, i) => {
      const ring = new T.Mesh(new T.TorusGeometry(radius, 0.0045, 5, 18), this.silk);
      ring.position.copy(axis).multiplyScalar(at);
      ring.quaternion.copy(turn);
      ring.rotateX(tilt);
      ring.rotateY(tilt * (i % 2 ? 1 : -0.6));
      this.group.add(ring);
      return ring;
    });
  }

  update(secondsLeft: number, nowS: number): void {
    this.group.visible = secondsLeft > 0;
    if (!this.group.visible) return;
    const hold = Math.min(1, secondsLeft / PEEL_S);
    this.silk.opacity = hold;
    // It shakes as the player pulls, and opens when it gives way.
    this.group.position.set(START.x + Math.sin(nowS * 55) * 0.0015, START.y, START.z);
    for (const ring of this.rings) ring.scale.setScalar(1 + (1 - hold) * 0.8);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const ring of this.rings) ring.geometry.dispose();
    this.silk.dispose();
  }
}
