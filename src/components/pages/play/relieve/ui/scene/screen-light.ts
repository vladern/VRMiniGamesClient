import type { Texture, WebGLRenderer } from 'three';
import type { ViewPart } from '../../domain/film/frame-layout.types';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

const AVERAGE = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform vec4 part;
in vec2 vUv;
out vec4 color;
const vec2 ZONES = vec2(4.0, 2.0);
void main() {
  vec2 corner = floor(vUv * ZONES) / ZONES;
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 6; y++)
    for (int x = 0; x < 6; x++)
      sum += pow(texture(image, (corner + (vec2(x, y) + 0.5) / 6.0 / ZONES) * part.xy + part.zw).rgb, vec3(2.2));
  color = vec4(sum / 36.0, 0.2);
}`;

/** Average colour of eight areas of the picture, eased over time: it is the light the film throws on the room. */
export class ScreenLight {
  private readonly target = new THREE.WebGLRenderTarget(4, 2, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  private readonly uniforms = { image: { value: null as Texture | null }, part: { value: new THREE.Vector4() } };
  private readonly pass = new FullscreenPass(AVERAGE, this.uniforms, true);

  get texture(): Texture {
    return this.target.texture;
  }

  update(renderer: WebGLRenderer, image: Texture, { x, y, width, height }: ViewPart): void {
    this.uniforms.image.value = image;
    this.uniforms.part.value.set(width, height, x, y);
    this.pass.render(renderer, this.target);
  }

  dispose(): void {
    this.target.dispose();
  }
}
