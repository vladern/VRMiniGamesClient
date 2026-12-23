import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { SKY_VERTEX } from '../../../../../../shared/scenery/night-sky.constants';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import { MODELS } from '../models.constants';
import { MIST, SUN_AT } from '../palette.constants';
import { DUSK_FRAGMENT } from './dusk-sky.constants';
import type { LitCoat } from './lit-coat';
import { MIST_FRAGMENT, MIST_VERTEX } from './mist-shader.constants';

/** Under the canal: it only shows beyond the yard, at the feet of the city. */
const MIST_Y = -9;
const MIST_R = { from: 20, to: 170 };

/** What doesn't take part in the game: the sky, the city, the yard and the mist around it. */
export class YardStage {
  readonly group: ThreeObject;
  private readonly isStill = prefersReducedMotion();
  private readonly sky: ThreeObject;
  private readonly mist: ThreeObject;
  private readonly mistLook: Record<string, { value: ThreeObject }>;
  private hasYard = false;

  constructor(
    T: Three,
    private readonly library: ModelLibrary,
    private readonly coat: LitCoat
  ) {
    const sun = { value: new T.Vector3(SUN_AT.x, SUN_AT.y, SUN_AT.z).normalize() };
    this.sky = new T.Mesh(
      new T.SphereGeometry(1, 32, 24),
      new T.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: DUSK_FRAGMENT, uniforms: { sun }, side: T.BackSide, depthWrite: false })
    );
    this.sky.frustumCulled = false;
    this.mistLook = { time: { value: 0 }, low: { value: new T.Color(MIST.low) }, high: { value: new T.Color(MIST.high) } };
    // In small pieces: some renderers draw triangles that start under the eye and end far away in front of everything.
    const ring = new T.RingGeometry(MIST_R.from, MIST_R.to, 40, 14).rotateX(-Math.PI / 2);
    this.mist = new T.Mesh(ring, new T.ShaderMaterial({ vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, uniforms: this.mistLook }));
    this.mist.position.y = MIST_Y;
    this.group = new T.Group();
    this.group.add(this.sky, this.mist);
  }

  draw(nowS: number): void {
    if (!this.hasYard) this.build();
    if (!this.isStill) this.mistLook['time'].value = nowS;
  }

  dispose(): void {
    for (const mesh of [this.sky, this.mist]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  private build(): void {
    const yard = this.library.copy(MODELS.yard);
    if (!yard) return;
    this.hasYard = true;
    this.coat.wear(yard);
    this.group.add(yard);
  }
}
