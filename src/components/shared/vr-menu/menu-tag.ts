import { TextPlate } from '../aframe/text-plate';
import type { Three, ThreeObject } from '../aframe/three.types';

const OVER_HAND_M = 0.07;

/** A small note over the left controller, until the player opens the menu for the first time. */
export class MenuTag {
  readonly plate: TextPlate;

  constructor(T: Three) {
    this.plate = new TextPlate(T, 0.11, 0.0275, 256, 64);
    this.plate.write(['X · MENU'], '#ffe14d');
    this.plate.mesh.name = 'menu-tag';
    this.plate.mesh.renderOrder = 890;
    this.plate.mesh.material.fog = false;
  }

  follow(hand: { x: number; y: number; z: number } | null, eye: ThreeObject): void {
    const { mesh } = this.plate;
    mesh.visible = hand !== null;
    if (!hand) return;
    mesh.position.set(hand.x, hand.y + OVER_HAND_M, hand.z);
    mesh.lookAt(eye.x, eye.y, eye.z);
  }

  dispose(): void {
    const { mesh } = this.plate;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
    this.plate.dispose();
  }
}
