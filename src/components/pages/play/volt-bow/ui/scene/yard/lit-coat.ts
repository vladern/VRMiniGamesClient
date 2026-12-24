import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { GRAIN_PX, grainPixels } from './grain-pixels';

/** One repeat of the grain, in meters. */
const GRAIN_M = 1.1;
/** A slow gust that crosses the yard, and a quick tremble on top. */
const BREEZE = `
  // In meters of the yard: the corners of the model may be packed at another scale.
  vec3 stands = (modelMatrix * vec4(position, 1.0)).xyz;
  float gust = sin(wind * 0.9 + stands.x * 0.35 + stands.z * 0.25) * 0.5 + 0.5;
  float tremble = sin(wind * 3.1 + stands.x * 2.3 + stands.z * 1.7);
  transformed.xz += color.a * vec2(0.07, 0.04) * (gust + 0.35 * tremble) / length(modelMatrix[0].xyz);
`;

/**
 * Material of what has its light baked in the texture: nothing to work out on each pixel but one more texture, a fine
 * grain that keeps the concrete sharp when the player comes close.
 * The plants have their light in the colors of the corners instead, and in the alpha how much the wind moves each one.
 */
export class LitCoat {
  private readonly grain: ThreeObject;
  private readonly made: ThreeObject[] = [];
  private readonly wind = { value: 0 };

  constructor(private readonly T: Three) {
    this.grain = new T.DataTexture(grainPixels(), GRAIN_PX, GRAIN_PX);
    Object.assign(this.grain, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  }

  /** Changes the material of a model; the one of the .glb is freed. */
  wear(model: ThreeObject): void {
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      const { map } = node.material;
      map.anisotropy = 4;
      node.material.dispose();
      node.material = this.paint(map);
    });
  }

  wearLeaves(model: ThreeObject): void {
    const material = new this.T.MeshBasicMaterial({ vertexColors: true, side: this.T.DoubleSide });
    this.made.push(material);
    material.onBeforeCompile = (shader: ThreeObject) => {
      shader.uniforms.wind = this.wind;
      shader.vertexShader = `uniform float wind;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${BREEZE}`)}`;
    };
    material.customProgramCacheKey = () => 'lit-leaves';
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      node.material.dispose();
      node.material = material;
    });
  }

  blow(nowS: number): void {
    this.wind.value = nowS;
  }

  /** The light is baked, so the night is a tint over it. */
  darken(night: number): void {
    for (const { color } of this.made) color.setRGB(1 - 0.72 * night, 1 - 0.7 * night, 1 - 0.5 * night);
  }

  dispose(): void {
    this.grain.dispose();
    for (const material of this.made) material.dispose();
  }

  private paint(map: ThreeObject): ThreeObject {
    const material = new this.T.MeshBasicMaterial({ map });
    this.made.push(material);
    material.onBeforeCompile = (shader: ThreeObject) => {
      shader.uniforms.grain = { value: this.grain };
      shader.vertexShader = `attribute vec2 uv1;\nvarying vec2 vMeters;\n${shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMeters = uv1 / ${GRAIN_M.toFixed(2)};`)}`;
      shader.fragmentShader = `uniform sampler2D grain;\nvarying vec2 vMeters;\n${shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.84 + 0.32 * texture2D(grain, vMeters).r;')}`;
    };
    material.customProgramCacheKey = () => 'lit-coat';
    return material;
  }
}
