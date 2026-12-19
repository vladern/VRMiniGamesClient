import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { distance } from '../../../domain/engine/vec';
import type { PocketAceBullet, Vec3 } from '../../../domain/pocket-ace.types';
import { PALETTE } from '../pocket-ace-palette.constants';
import { buildNoiseTexture } from './noise-texture';
import { PLASMA_FRAGMENT, PLASMA_VERTEX } from './plasma-shader.constants';

/** Every enemy bullet, a ball of plasma, in a single draw call of two triangles each. */
export class PlasmaBullets {
  readonly mesh: ThreeObject;
  private readonly noise: ThreeObject;
  private readonly seeds: ThreeObject;
  private readonly matrix: ThreeObject;

  constructor(
    T: Three,
    private readonly max: number
  ) {
    this.noise = buildNoiseTexture(T);
    const material = new T.ShaderMaterial({
      vertexShader: PLASMA_VERTEX,
      fragmentShader: PLASMA_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: {
        noise: { value: this.noise },
        tint: { value: new T.Color(PALETTE.bullet) },
        deep: { value: new T.Color(PALETTE.bulletDeep) },
        timeS: { value: 0 },
      },
    });
    const geometry = new T.PlaneGeometry(2, 2);
    this.seeds = new T.InstancedBufferAttribute(new Float32Array(max), 1);
    geometry.setAttribute('seed', this.seeds);
    this.mesh = new T.InstancedMesh(geometry, material, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.matrix = new T.Matrix4();
  }

  /** Drawn from far to near, so a ball in front covers the ones behind it. */
  draw(bullets: readonly PocketAceBullet[], head: Vec3, nowS: number): void {
    const sorted = bullets
      .slice(0, this.max)
      .map((bullet) => ({ bullet, far: distance(bullet.pos, head) }))
      .sort((a, b) => b.far - a.far);
    const count = sorted.length;
    for (let i = 0; i < count; i++) {
      const { id, pos, radius } = sorted[i].bullet;
      this.matrix.makeScale(radius, radius, radius).setPosition(pos.x, pos.y, pos.z);
      this.mesh.setMatrixAt(i, this.matrix);
      // Its own look, that stays with it while others come and go.
      this.seeds.setX(i, (id * 0.618) % 1);
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.seeds.needsUpdate = true;
    this.mesh.material.uniforms.timeS.value = nowS % 1000;
  }

  dispose(): void {
    this.noise.dispose();
  }
}
