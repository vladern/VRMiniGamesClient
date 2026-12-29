import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import type { DepthMap } from '../../domain/ports/depth-estimator.port';
import type { Around } from '../../domain/around.types';
import type { StoredDepth } from './depth-store.types';
import { FullscreenPass } from './fullscreen-pass';
import { PictureMarks } from './picture-marks';
import { THREE } from './three';

const REFINED_LONG_SIDE = 640;

/** Joint bilateral filter: depth is averaged only with neighbours of a similar colour, so edges follow the image. */
const REFINE = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform sampler2D nextMap;
uniform sampler2D choice;
uniform float blend;
uniform vec2 texel;
in vec2 vUv;
out vec4 color;
float depthAt(vec2 spot, float part) {
  vec2 place = vec2(spot.x, 1.0 - spot.y);
  return mix(texture(depthMap, place).r, texture(nextMap, place).r, part);
}
void main() {
  // Between two shots there is nothing to blend: the map is that of the shot the picture belongs to.
  float part = blend < 0.0 ? texelFetch(choice, ivec2(0), 0).r : blend;
  vec3 center = texture(image, vUv).rgb;
  float sum = 0.0;
  float total = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 spot = vUv + vec2(x, y) * texel;
      vec3 difference = texture(image, spot).rgb - center;
      float weight = exp(-dot(difference, difference) * 60.0 - float(x * x + y * y) * 0.35);
      sum += depthAt(spot, part) * weight;
      total += weight;
    }
  }
  color = vec4(sum / total, 0.0, 0.0, 1.0);
}`;

/** Holds the latest depth maps and sharpens the one in use to the edges of its frame. */
export class DepthStore {
  readonly maps: StoredDepth[] = [];
  private readonly refined: WebGLRenderTarget;
  private readonly uniforms = {
    image: { value: null as Texture | null },
    depthMap: { value: null as Texture | null },
    nextMap: { value: null as Texture | null },
    choice: { value: null as Texture | null },
    blend: { value: 0 },
    texel: { value: [0, 0] },
  };
  private readonly marks: PictureMarks;
  private readonly pass = new FullscreenPass(REFINE, this.uniforms);

  constructor(videoWidth: number, videoHeight: number, private readonly capacity: number) {
    // One more than the maps, for the frame the AI is busy with.
    this.marks = new PictureMarks(capacity + 1);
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

  add({ data, width, height }: DepthMap, about: Omit<StoredDepth, 'texture'>): void {
    const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat, THREE.UnsignedByteType);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    if (this.maps.length === this.capacity) this.maps.shift()?.texture.dispose();
    this.maps.push({ ...about, texture });
  }

  mark(renderer: WebGLRenderer, frame: VideoFrame): number {
    return this.marks.take(renderer, frame);
  }

  refine(renderer: WebGLRenderer, image: Texture, { before, after, mix }: Around<StoredDepth>): void {
    const isCut = after !== before && after.startsShot;
    this.uniforms.image.value = image;
    this.uniforms.depthMap.value = before.texture;
    this.uniforms.nextMap.value = after.texture;
    const { width, height } = before.texture.image as { width: number; height: number };
    this.uniforms.texel.value = [1 / width, 1 / height];
    this.uniforms.blend.value = isCut ? -1 : mix;
    if (isCut) this.uniforms.choice.value = this.marks.choose(renderer, image, before.mark, after.mark);
    this.pass.render(renderer, this.refined);
  }

  clear(): void {
    for (const { texture } of this.maps) texture.dispose();
    this.maps.length = 0;
  }

  dispose(): void {
    this.clear();
    this.refined.dispose();
    this.marks.dispose();
  }
}
