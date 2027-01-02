import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { Thread, ThreadKind } from './spider-threads.types';

/** Each thread is a solid core with, if it is dangerous or magic, a glow around it. Radii in meters. */
const STYLES: Record<ThreadKind, { core: string; glow: string; radius: number; glowRadius: number }> = {
  silk: { core: '#cfe9f5', glow: '#7fb8d8', radius: 0.008, glowRadius: 0 },
  laser: { core: '#fff0f4', glow: '#ff1f4f', radius: 0.02, glowRadius: 0.08 },
  medicine: { core: '#d9ffe4', glow: '#3dff7a', radius: 0.016, glowRadius: 0.06 },
};
const KINDS = Object.keys(STYLES) as ThreadKind[];
/** Seven spiders, each with its thread at most, and the ones of the pairs. */
const MAX_THREADS = 12;

/** The threads of the spiders. Every kind is one or two draws, however many there are. */
export class SpiderThreads {
  private readonly group: ThreeObject;
  private readonly tube: ThreeObject;
  private readonly layers: { kind: ThreadKind; radius: number; mesh: ThreeObject }[] = [];
  private readonly up: ThreeObject;
  private readonly along: ThreeObject;
  private readonly middle: ThreeObject;
  private readonly turn: ThreeObject;
  private readonly size: ThreeObject;
  private readonly matrix: ThreeObject;

  constructor(T: Three, private readonly world: ThreeObject) {
    this.group = new T.Group();
    this.tube = new T.CylinderGeometry(1, 1, 1, 6, 1, true);
    this.up = new T.Vector3(0, 1, 0);
    this.along = new T.Vector3();
    this.middle = new T.Vector3();
    this.turn = new T.Quaternion();
    this.size = new T.Vector3();
    this.matrix = new T.Matrix4();
    for (const kind of KINDS) {
      const { core, glow, radius, glowRadius } = STYLES[kind];
      this.addLayer(T, kind, radius, { color: core });
      if (glowRadius > 0) {
        this.addLayer(T, kind, glowRadius, { color: glow, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending });
      }
    }
    world.add(this.group);
  }

  update(threads: readonly Thread[]): void {
    for (const { kind, radius, mesh } of this.layers) {
      let count = 0;
      for (const thread of threads) {
        if (thread.kind !== kind || count >= MAX_THREADS) continue;
        mesh.setMatrixAt(count++, this.place(thread, radius));
      }
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.world.remove(this.group);
    this.tube.dispose();
    for (const { mesh } of this.layers) {
      mesh.material.dispose();
      mesh.dispose();
    }
  }

  private addLayer(T: Three, kind: ThreadKind, radius: number, look: object): void {
    const mesh = new T.InstancedMesh(this.tube, new T.MeshBasicMaterial(look), MAX_THREADS);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.group.add(mesh);
    this.layers.push({ kind, radius, mesh });
  }

  private place({ from, to }: Thread, radius: number): ThreeObject {
    this.along.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const length = this.along.length() || 1e-3;
    this.middle.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    this.turn.setFromUnitVectors(this.up, this.along.divideScalar(length));
    return this.matrix.compose(this.middle, this.turn, this.size.set(radius, length, radius));
  }
}
