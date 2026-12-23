import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { GATE } from '../../../domain/yard.constants';
import { CYAN, RED } from '../palette.constants';

/** They hang in a row from the iron bar over the doors. */
const ROW = { count: 10, x: 7.95, y: -0.72, wide: 3.7 };
const SIZE = { wide: 0.085, high: 0.17 };
const DARK = '#1b1d22';
/** With this much life left, the crystals still lit start to flicker. */
const LOW = 0.35;

/** The life of the gate, as crystals that go out one by one and turn from blue to red. */
export class GateCrystals {
  readonly mesh: ThreeObject;
  private readonly pool: InstancePool;
  private readonly full: ThreeObject;
  private readonly empty: ThreeObject;
  private readonly dark: ThreeObject;
  private readonly lit: ThreeObject;

  constructor(T: Three) {
    this.full = new T.Color(CYAN);
    this.empty = new T.Color(RED);
    this.dark = new T.Color(DARK);
    this.lit = new T.Color();
    const gem = new T.OctahedronGeometry(1).toNonIndexed();
    // Each face with its own shade, so that it looks cut without any light.
    const shades = Array.from({ length: gem.attributes.position.count }, (_, i) => 0.55 + 0.15 * (Math.floor(i / 3) % 4)).flatMap((shade) => [shade, shade, shade]);
    gem.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
    this.pool = new InstancePool(T, gem, new T.MeshBasicMaterial({ vertexColors: true }), ROW.count);
    this.mesh = this.pool.mesh;
  }

  draw(health: number, nowS: number): void {
    this.lit.copy(this.empty).lerp(this.full, Math.min(1, health * 1.4)).multiplyScalar(1.35);
    if (health < LOW) this.lit.multiplyScalar(0.8 + 0.2 * Math.sin(nowS * 9));
    this.pool.begin();
    for (let i = 0; i < ROW.count; i++) {
      const { next } = this.pool;
      const isLit = health * ROW.count > i + 0.02;
      next.position.set(ROW.x, ROW.y - 0.02 * (i % 3), GATE.z + ((i + 0.5) / ROW.count - 0.5) * ROW.wide);
      next.rotation.set(0, i * 1.3, 0);
      next.scale.set(SIZE.wide, SIZE.high, SIZE.wide);
      this.pool.push(isLit ? this.lit : this.dark);
    }
    this.pool.end();
  }

  dispose(): void {
    this.pool.dispose();
  }
}
