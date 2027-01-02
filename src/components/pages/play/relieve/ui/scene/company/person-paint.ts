import type { IUniform, RawShaderMaterial, Texture } from 'three';
import { SNACK_FRAGMENT, SNACK_VERTEX } from '../snacks/snack-shader';
import { THREE } from '../three';
import type { MovingPaint } from './person-looks.types';

/** The materials of the people and what they wear, all under the same light. */
export class PersonPaint {
  /** For shapes with a colour at each corner. */
  readonly plain: RawShaderMaterial;
  private readonly pictured = new Map<Texture, RawShaderMaterial>();

  constructor(private readonly light: Record<string, IUniform>) {
    this.plain = this.material({}, light);
  }

  /** For a model with its picture. */
  with(picture: Texture, shining: number): RawShaderMaterial {
    let material = this.pictured.get(picture);
    if (!material) {
      material = this.material({ PICTURE: '' }, { ...this.light, picture: { value: picture }, shining: { value: shining } });
      this.pictured.set(picture, material);
    }
    return material;
  }

  /** For a hand, which has bones. Whoever asks for it disposes of it. */
  skinned(picture: Texture, shining: number): RawShaderMaterial {
    return this.material({ PICTURE: '', BONES: '' }, { ...this.light, picture: { value: picture }, shining: { value: shining } });
  }

  /** For a mouth, which each one moves on their own. Whoever asks for it disposes of it. */
  moving(picture: Texture, shining: number): MovingPaint {
    const moves = { value: 0 };
    return { moves, material: this.material({ PICTURE: '', MOVES: '' }, { ...this.light, picture: { value: picture }, shining: { value: shining }, moves }) };
  }

  dispose(): void {
    this.plain.dispose();
    for (const material of this.pictured.values()) material.dispose();
  }

  private material(defines: Record<string, string>, uniforms: Record<string, IUniform>): RawShaderMaterial {
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SNACK_VERTEX, fragmentShader: SNACK_FRAGMENT, side: THREE.DoubleSide, defines, uniforms });
  }
}
