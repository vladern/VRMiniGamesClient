import { TextPlate } from '../../../../../../shared/aframe/text-plate';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { Vec3 } from '../../../domain/volt-bow.types';

const PLATES = 8;
const LIFE_S = 0.95;
/** Size for each meter of distance, so that far ones can be read too. */
const PER_M = 0.058;

/** Points that float up from what was hit. */
export class ScorePops {
  readonly group: ThreeObject;
  private readonly pops: { plate: TextPlate; ageS: number; at: Vec3 }[];
  private last = 0;

  constructor(T: Three) {
    this.group = new T.Group();
    this.pops = Array.from({ length: PLATES }, () => ({ plate: new TextPlate(T, 2.4, 0.6, 256, 64), ageS: LIFE_S, at: { x: 0, y: 0, z: 0 } }));
    for (const { plate } of this.pops) {
      plate.mesh.renderOrder = 5;
      // Always over the fire of the explosion.
      plate.mesh.material.depthTest = false;
      this.group.add(plate.mesh);
    }
  }

  add(text: string, at: Vec3, color: string): void {
    this.last = (this.last + 1) % PLATES;
    const pop = this.pops[this.last];
    pop.plate.write([text], color);
    pop.ageS = 0;
    pop.at = at;
  }

  draw(eye: Vec3, dt: number): void {
    for (const pop of this.pops) {
      pop.ageS += dt;
      const { mesh } = pop.plate;
      const t = pop.ageS / LIFE_S;
      mesh.visible = t < 1;
      if (!mesh.visible) continue;
      const { x, y, z } = pop.at;
      mesh.position.set(x, y + 0.8 + t * 0.7, z + 0.3);
      mesh.lookAt(eye.x, eye.y, eye.z);
      mesh.scale.setScalar(Math.max(0.3, Math.hypot(x - eye.x, y - eye.y, z - eye.z) * PER_M) * Math.min(1, t * 9 + 0.4));
      mesh.material.opacity = Math.min(1, (1 - t) * 2.5);
    }
  }

  dispose(): void {
    for (const { plate } of this.pops) {
      plate.mesh.geometry.dispose();
      plate.mesh.material.dispose();
      plate.dispose();
    }
  }
}
