import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { Vec3 } from '../../../domain/volt-bow.types';
import { RED } from '../palette.constants';
import { GLASS_FRAGMENT, GLASS_VERTEX, SIGHT } from './sight-glass.constants';

/** The glass in the ring of the bow, with a dot of light where the arrow will land. */
export class SightGlass {
  readonly mesh: ThreeObject;
  private readonly uniforms: Record<string, { value: ThreeObject }>;

  constructor(T: Three) {
    const axis = (): { value: ThreeObject } => ({ value: new T.Vector3() });
    this.uniforms = { middle: axis(), across: axis(), over: axis(), aim: axis(), color: { value: new T.Color(RED) }, radius: { value: SIGHT.r }, power: { value: 0 } };
    const material = new T.ShaderMaterial({
      vertexShader: GLASS_VERTEX,
      fragmentShader: GLASS_FRAGMENT,
      uniforms: this.uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    this.mesh = new T.Mesh(new T.CircleGeometry(SIGHT.r, 40), material);
    this.mesh.position.set(0, SIGHT.y, SIGHT.z);
    this.mesh.renderOrder = 5;
  }

  /** `aim` is where the arrow would land; null while the bow is not drawn. */
  draw(aim: Vec3 | null, pull: number): void {
    this.mesh.visible = aim !== null;
    if (!aim) return;
    const { middle, across, over, aim: place, power } = this.uniforms;
    this.mesh.updateWorldMatrix(true, false);
    this.mesh.matrixWorld.extractBasis(across.value, over.value, middle.value);
    across.value.normalize();
    over.value.normalize();
    middle.value.setFromMatrixPosition(this.mesh.matrixWorld);
    place.value.set(aim.x, aim.y, aim.z);
    power.value = Math.min(1, pull * 2);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
