import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import type { Vec3 } from '../../../domain/volt-bow.types';
import { BURST_S } from './firework-show';
import type { FireworkShow } from './firework-show';
import type { Burst, Rocket } from './firework-show.types';

const STARS = 90;
const MOST_BURSTS = 8;
const DRAG = 2.3;
/** Each star leaves a line of light as long as its way in this time. */
const TAIL_S = 0.11;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Stars of light that open and fall. One draw call for the whole show. */
export class Fireworks {
  readonly mesh: ThreeObject;
  private readonly pool: InstancePool;
  private readonly ahead: ThreeObject;

  constructor(T: Three) {
    const look = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false };
    this.pool = new InstancePool(T, new T.OctahedronGeometry(1), new T.MeshBasicMaterial(look), (STARS + 1) * MOST_BURSTS + 40);
    this.mesh = this.pool.mesh;
    this.ahead = new T.Vector3();
  }

  draw({ rockets, bursts }: Pick<FireworkShow, 'rockets' | 'bursts'>): void {
    this.pool.begin();
    for (const rocket of rockets) this.rise(rocket);
    for (const burst of bursts) this.open(burst);
    this.pool.end();
  }

  dispose(): void {
    this.pool.dispose();
  }

  private rise({ from, to, ageS, flightS, color }: Rocket): void {
    const at = (t: number): Vec3 => {
      const share = Math.min(1, Math.max(0, t / flightS));
      const up = 1 - (1 - share) ** 2;
      return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * up, z: from.z };
    };
    for (let i = 0; i < 4; i++) this.star(at(ageS - i * 0.05), at(ageS - i * 0.05 + 0.03), 0.05 - i * 0.01, i ? '#ffc27a' : color, 1.6 - i * 0.35);
  }

  private open({ at, ageS, colors, shape, seed }: Burst): void {
    const t = ageS / BURST_S;
    const speed = shape === 'willow' ? 7.4 : 11;
    const falls = shape === 'willow' ? 2.2 : 1.1;
    const place = ([x, y, z]: readonly number[], s: number): Vec3 => {
      const far = (speed * (1 - Math.exp(-DRAG * s))) / DRAG;
      return { x: at.x + x * far, y: at.y + y * far - falls * s * s, z: at.z + z * far };
    };
    // The flash of the bang.
    if (ageS < 0.12) this.star(at, at, 0.55 - ageS * 3, '#fff3dc', 2);
    for (let i = 0; i < STARS; i++) {
      const way = shape === 'ring' ? this.onRing(i, seed) : this.onBall(i, seed);
      const twinkle = t > 0.45 ? 0.55 + 0.45 * Math.sin(ageS * 34 + i * 2.4) : 1;
      const light = (ageS < 0.08 ? 4 : 2.6) * (1 - t) ** 1.2 * twinkle;
      this.star(place(way, ageS), place(way, Math.max(0, ageS - TAIL_S)), 0.055 * (1 - t * 0.4), shape === 'willow' ? '#ffc861' : colors[i % 3 ? 0 : 1], light);
    }
  }

  /** Evenly over a ball, a bit further out or in. */
  private onBall(i: number, seed: number): readonly number[] {
    const y = 1 - (2 * (i + 0.5)) / STARS;
    const out = Math.sqrt(1 - y * y);
    const a = i * GOLDEN + seed;
    const vary = 0.86 + 0.14 * Math.sin(i * 12.9 + seed);
    return [Math.cos(a) * out * vary, y * vary, Math.sin(a) * out * vary];
  }

  /** A leaning ring with a small ball inside. */
  private onRing(i: number, seed: number): readonly number[] {
    if (i % 3 === 0) return this.onBall(i, seed).map((value) => value * 0.42);
    const a = (i / STARS) * Math.PI * 2;
    const lean = 0.5 + 0.5 * Math.sin(seed * 2.1);
    return [Math.cos(a) * 1.05, Math.sin(a) * Math.sin(lean) * 1.05, Math.sin(a) * Math.cos(lean) * 1.05];
  }

  private star(at: Vec3, next: Vec3, size: number, color: string, power: number): void {
    const pose = this.pool.next;
    pose.position.set(at.x, at.y, at.z);
    this.ahead.set(next.x, next.y, next.z);
    const long = Math.max(size, pose.position.distanceTo(this.ahead));
    pose.lookAt(this.ahead);
    pose.scale.set(size, size, long);
    this.pool.push(color, power);
  }
}
