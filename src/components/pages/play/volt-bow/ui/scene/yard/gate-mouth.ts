import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { GATE, YARD_Y } from '../../../domain/yard.constants';

const WIDE = 4.16;
const HIGH = 3.05;
/** Just behind the doors. */
const AT_X = 8.74;
/** Light of the fire inside, from the floor up. */
const GLOW = ['#ff6a1c', '#6e1a06', '#120505', '#030203'];

/** What is seen where the doors were: the dark, with a fire inside. */
export class GateMouth {
  readonly mesh: ThreeObject;

  constructor(T: Three) {
    const hole = new T.PlaneGeometry(WIDE, HIGH, 1, GLOW.length - 1);
    // The rows of the plane go from the top down.
    const colors = [...GLOW].reverse().flatMap((color) => [...new T.Color(color).toArray(), ...new T.Color(color).toArray()]);
    hole.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.mesh = new T.Mesh(hole, new T.MeshBasicMaterial({ vertexColors: true }));
    this.mesh.position.set(AT_X, YARD_Y + HIGH / 2, GATE.z);
    this.mesh.rotation.y = -Math.PI / 2;
  }

  draw(isOpen: boolean, nowS: number): void {
    this.mesh.visible = isOpen;
    this.mesh.material.color.setScalar(0.8 + 0.14 * Math.sin(nowS * 9) + 0.08 * Math.sin(nowS * 21));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
