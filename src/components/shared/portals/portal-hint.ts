import { TextPlate } from '../aframe/text-plate';
import type { Three, ThreeObject } from '../aframe/three.types';

const SHOWN_S = 7;
const FADE_S = 0.6;
const AWAY_M = 1.3;
/** Low enough to leave the game free. */
const DROP_M = 0.55;

/** A line at the feet of the view that tells how to open the portals. It goes away by itself. */
export class PortalHint {
  private readonly plate: TextPlate;
  private age = 0;

  constructor(T: Three, world: ThreeObject, eye: ThreeObject, look: ThreeObject) {
    this.plate = new TextPlate(T, 0.9, 0.055, 1300, 80);
    this.plate.write(['HOLD THE LEFT STICK TO CHANGE GAME'], '#ffe14d');
    const { mesh } = this.plate;
    mesh.name = 'portal-hint';
    mesh.renderOrder = 890;
    mesh.material.depthTest = false;
    mesh.material.fog = false;
    const flat = Math.hypot(look.x, look.z) || 1;
    mesh.position.set(eye.x + (look.x / flat) * AWAY_M, eye.y - DROP_M, eye.z + (look.z / flat) * AWAY_M);
    mesh.lookAt(eye.x, eye.y, eye.z);
    world.add(mesh);
  }

  /** False once it is over. */
  step(dt: number): boolean {
    this.age += dt;
    this.plate.mesh.material.opacity = Math.min(1, this.age / FADE_S, Math.max(0, (SHOWN_S - this.age) / FADE_S));
    return this.age < SHOWN_S;
  }

  dispose(): void {
    const { mesh } = this.plate;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
    this.plate.dispose();
  }
}
