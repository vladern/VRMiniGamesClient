import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import type { DepthMap } from '../../domain/ports/depth-estimator.port';
import type { StoredFrame } from './frame-store.types';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

const CAPACITY = 6;
const REFINED_LONG_SIDE = 640;

/** Joint bilateral filter: depth is averaged only with neighbours of a similar colour, so edges follow the image. */
const REFINE = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform vec2 texel;
in vec2 vUv;
out vec4 color;
void main() {
  vec3 center = texture(image, vUv).rgb;
  float sum = 0.0;
  float total = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 spot = vUv + vec2(x, y) * texel;
      vec3 difference = texture(image, spot).rgb - center;
      float weight = exp(-dot(difference, difference) * 60.0 - float(x * x + y * y) * 0.35);
      sum += texture(depthMap, vec2(spot.x, 1.0 - spot.y)).r * weight;
      total += weight;
    }
  }
  color = vec4(sum / total, 0.0, 0.0, 1.0);
}`;

/** Holds the latest depth maps and sharpens the one in use to the edges of its frame. */
export class DepthStore {
  readonly maps: StoredFrame[] = [];
  private readonly refined: WebGLRenderTarget;
  private readonly uniforms = { image: { value: null as Texture | null }, depthMap: { value: null as Texture | null }, texel: { value: [0, 0] } };
  private readonly pass = new FullscreenPass(REFINE, this.uniforms);

  constructor(videoWidth: number, videoHeight: number) {
    const scale = REFINED_LONG_SIDE / Math.max(videoWidth, videoHeight);
    this.refined = new THREE.WebGLRenderTarget(Math.round(videoWidth * scale), Math.round(videoHeight * scale), {
      depthBuffer: false,
      format: THREE.RedFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
  }

  get texture(): Texture {
    return this.refined.texture;
  }

  add({ data, width, height }: DepthMap, time: number): void {
    const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat, THREE.UnsignedByteType);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    this.uniforms.texel.value = [1 / width, 1 / height];
    if (this.maps.length === CAPACITY) this.maps.shift()?.texture.dispose();
    this.maps.push({ time, texture });
  }

  refine(renderer: WebGLRenderer, image: Texture, depthMap: Texture): void {
    this.uniforms.image.value = image;
    this.uniforms.depthMap.value = depthMap;
    this.pass.render(renderer, this.refined);
  }

  clear(): void {
    for (const { texture } of this.maps) texture.dispose();
    this.maps.length = 0;
  }

  dispose(): void {
    this.clear();
    this.refined.dispose();
  }
}
