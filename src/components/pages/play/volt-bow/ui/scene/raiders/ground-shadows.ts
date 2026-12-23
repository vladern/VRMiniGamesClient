import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { RAIDERS } from '../../../domain/volt-bow.constants';
import type { Raider } from '../../../domain/volt-bow.types';
import { YARD_Y } from '../../../domain/yard.constants';
import { SUN_AT } from '../palette.constants';

const MAX = 80;
const OVER_FLOOR_M = 0.03;
/** Length of a shadow for each meter of height. */
const STRETCH = Math.hypot(SUN_AT.x, SUN_AT.z) / SUN_AT.y;
const AWAY = Math.atan2(-SUN_AT.x, -SUN_AT.z);

const VERTEX = `
  varying vec2 vAt;
  void main() {
    vAt = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT = `
  varying vec2 vAt;
  void main() {
    float dark = 1.0 - smoothstep(0.35, 1.0, length(vAt));
    gl_FragColor = vec4(0.03, 0.025, 0.05, dark * 0.62);
  }
`;

/** Soft shadows under the robots: a dark spot at their feet and, on the flat yard, the one that the low sun casts away from them. */
export class GroundShadows {
  readonly mesh: ThreeObject;
  private readonly pool: InstancePool;

  constructor(T: Three) {
    const material = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
    this.pool = new InstancePool(T, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, MAX);
    this.mesh = this.pool.mesh;
  }

  draw(raiders: readonly Raider[]): void {
    this.pool.begin();
    for (const { kind, pos } of raiders) {
      const { ball, wide } = RAIDERS[kind];
      this.spot(pos.x, pos.y, pos.z, wide * 2.8, wide * 2.8);
      if (Math.abs(pos.y - YARD_Y) > 0.02) continue;
      // The shadow of a ball is an oval, away from the feet.
      const far = ball.y * STRETCH;
      this.spot(pos.x + Math.sin(AWAY) * far, pos.y, pos.z + Math.cos(AWAY) * far, ball.r * 2.3, ball.r * 2.3 * Math.hypot(1, STRETCH));
    }
    this.pool.end();
  }

  dispose(): void {
    this.pool.dispose();
  }

  private spot(x: number, y: number, z: number, wide: number, long: number): void {
    const { next } = this.pool;
    next.position.set(x, y + OVER_FLOOR_M, z);
    next.rotation.set(0, AWAY, 0);
    next.scale.set(wide, 1, long);
    this.pool.push('#ffffff');
  }
}
