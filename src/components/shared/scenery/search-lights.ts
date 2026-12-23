import type { Three, ThreeObject } from '../aframe/three.types';
import { InstancePool } from '../effects/instance-pool';
import { BEAM_FRAGMENT, BEAM_VERTEX } from './beam-shader.constants';
import type { SearchLight } from './search-lights.types';

const WIDTH_PER_M = 0.09;

/** Beams that sweep the sky, all in one draw call. */
export class SearchLights {
  private readonly pool: InstancePool;

  constructor(T: Three, private readonly lights: readonly SearchLight[], private readonly isStill: boolean) {
    // The lamp is at the origin and the beam goes up.
    const cone = new T.CylinderGeometry(1, 0.06, 1, 20, 1, true).translate(0, 0.5, 0);
    const material = new T.ShaderMaterial({
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    this.pool = new InstancePool(T, cone, material, lights.length);
    this.pool.mesh.renderOrder = -1;
    this.update(0);
  }

  get mesh(): ThreeObject {
    return this.pool.mesh;
  }

  update(timeS: number): void {
    const t = this.isStill ? 0 : timeS;
    this.pool.begin();
    this.lights.forEach(({ at, color, length, heading, lean, swing, speed }, i) => {
      const { next } = this.pool;
      next.position.set(...at);
      next.rotation.set(-lean - Math.sin(t * speed * 0.7 + i) * swing * 0.4, heading + Math.sin(t * speed + i * 2.1) * swing, 0, 'YXZ');
      next.scale.set(length * WIDTH_PER_M, length, length * WIDTH_PER_M);
      this.pool.push(color);
    });
    this.pool.end();
  }

  dispose(): void {
    this.pool.dispose();
  }
}
