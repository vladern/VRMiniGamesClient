import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { ARMOR_FRAGMENT, ARMOR_VERTEX } from './armor-shader.constants';

const SIZE = 1.55;
/** How fast it closes and breaks, in parts of the whole per second. */
const CLOSE_RATE = 2.5;
const OPEN_RATE = 3.5;

/** The closed armor of a boss: while it is there, nothing hurts it. */
export class BossShell {
  readonly mesh: ThreeObject;
  private up = 0;
  private lastS: number | null = null;

  constructor(T: Three, private readonly radius: number, color: string) {
    this.mesh = new T.Mesh(
      new T.SphereGeometry(1, 32, 20),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { tint: { value: new T.Color(color) }, up: { value: 0 }, time: { value: 0 } },
        vertexShader: ARMOR_VERTEX,
        fragmentShader: ARMOR_FRAGMENT,
      })
    );
    this.mesh.visible = false;
  }

  update(isClosed: boolean, nowS: number, isCalm: boolean): void {
    const dt = Math.min(0.1, nowS - (this.lastS ?? nowS));
    this.lastS = nowS;
    this.up = isClosed ? Math.min(1, this.up + dt * CLOSE_RATE) : Math.max(0, this.up - dt * OPEN_RATE);
    this.mesh.visible = this.up > 0;
    const { uniforms } = this.mesh.material;
    uniforms.up.value = this.up;
    uniforms.time.value = isCalm ? 0 : nowS;
    // It bursts outwards when it opens.
    this.mesh.scale.setScalar(this.radius * SIZE * (isClosed ? 1 : 1 + (1 - this.up) * 0.25));
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
