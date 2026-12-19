import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { Vec3 } from '../../domain/pocket-ace.types';
import { buildBurst } from './pocket-ace-meshes';

const BURST_S = 0.35;

/** The flash and the shock ring where something exploded. */
export class BurstYard {
  private bursts: { mesh: ThreeObject; size: number; ageS: number }[] = [];

  constructor(
    private readonly T: Three,
    private readonly root: ThreeObject
  ) {}

  /** The ring faces `viewer`. */
  add(at: Vec3, size: number, viewer: Vec3): void {
    const mesh = buildBurst(this.T);
    mesh.position.set(at.x, at.y, at.z);
    mesh.lookAt(viewer.x, viewer.y, viewer.z);
    mesh.scale.setScalar(0.5 * size);
    this.root.add(mesh);
    this.bursts.push({ mesh, size, ageS: 0 });
  }

  draw(dt: number): void {
    this.bursts = this.bursts.filter((burst) => {
      burst.ageS += dt;
      const t = burst.ageS / BURST_S;
      const { mesh, size } = burst;
      if (t >= 1) {
        this.root.remove(mesh);
        for (const part of mesh.children) {
          part.geometry.dispose();
          part.material.dispose();
        }
        return false;
      }
      const [flash, ring] = mesh.children;
      mesh.scale.setScalar((0.5 + Math.sqrt(t) * 2.5) * size);
      flash.scale.setScalar(1 - t * 0.6);
      flash.material.opacity = (1 - t) ** 2;
      ring.material.opacity = 1 - t;
      return true;
    });
  }
}
