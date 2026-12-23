import type { Three, ThreeObject } from '../aframe/three.types';
import { InstancePool } from '../effects/instance-pool';

const CARS = 14;
const LANES = [
  { y: 15, r: 41, speed: 7 },
  { y: 21, r: 60, speed: -9 },
  { y: 10, r: 44, speed: -6 },
];

/** Flying cars that go around the city: a white light in front, a red one behind and a short trail. */
export class SkyTraffic {
  private readonly pool: InstancePool;

  constructor(T: Three) {
    this.pool = new InstancePool(T, new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ fog: false }), CARS * 3);
    this.update(0);
  }

  get mesh(): ThreeObject {
    return this.pool.mesh;
  }

  update(timeS: number): void {
    this.pool.begin();
    for (let i = 0; i < CARS; i++) {
      const { y, r, speed } = LANES[i % LANES.length];
      const a = i * 2.4 + (timeS * speed) / r;
      const height = y + Math.sin(i * 5.1) * 2.5 + Math.sin(timeS * 0.6 + i) * 0.2;
      this.box(a, r, height, [1.7, 0.42, 0.7], 0, '#0b0e18');
      this.box(a, r, height, [0.3, 0.2, 0.75], Math.sign(speed), i % 3 ? '#e8f6ff' : '#5fe9ff');
      this.box(a, r, height, [1.5, 0.14, 0.6], -1.45 * Math.sign(speed), i % 2 ? '#ff2b4a' : '#ff7a1a');
    }
    this.pool.end();
  }

  dispose(): void {
    this.pool.dispose();
  }

  /** `ahead` moves the box along the lane, in half cars. */
  private box(a: number, r: number, y: number, size: readonly [number, number, number], ahead: number, color: string): void {
    const at = a + (ahead * 0.95) / r;
    const { next } = this.pool;
    next.position.set(Math.sin(at) * r, y, -Math.cos(at) * r);
    next.rotation.set(0, -at, 0);
    next.scale.set(...size);
    this.pool.push(color);
  }
}
