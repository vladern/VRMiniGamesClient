import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { GRAIN_PX, grainPixels } from './grain-pixels';

/** One repeat of the grain, in meters. */
const GRAIN_M = 1.1;
/**
 * Material of what has its light baked in the texture: nothing to work out on each pixel but one more texture, a fine
 * grain that keeps the concrete sharp when the player comes close.
 */
export class LitCoat {
  private readonly grain: ThreeObject;
  private readonly made: ThreeObject[] = [];

  constructor(private readonly T: Three) {
    this.grain = new T.DataTexture(grainPixels(), GRAIN_PX, GRAIN_PX);
    Object.assign(this.grain, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  }

  /** Changes the material of a model; the one of the .glb is freed. The far city goes without the grain. */
  wear(model: ThreeObject): void {
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      const { map } = node.material;
      map.anisotropy = 4;
      node.material.dispose();
      node.material = this.paint(map, node.name !== 'city');
    });
  }

  dispose(): void {
    this.grain.dispose();
    for (const material of this.made) material.dispose();
  }

  private paint(map: ThreeObject, isNear: boolean): ThreeObject {
    const material = new this.T.MeshBasicMaterial({ map });
    this.made.push(material);
    if (!isNear) return material;
    material.onBeforeCompile = (shader: ThreeObject) => {
      shader.uniforms.grain = { value: this.grain };
      shader.vertexShader = `attribute vec2 uv1;\nvarying vec2 vMeters;\n${shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMeters = uv1 / ${GRAIN_M.toFixed(2)};`)}`;
      shader.fragmentShader = `uniform sampler2D grain;\nvarying vec2 vMeters;\n${shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.84 + 0.32 * texture2D(grain, vMeters).r;')}`;
    };
    material.customProgramCacheKey = () => 'lit-coat';
    return material;
  }
}
