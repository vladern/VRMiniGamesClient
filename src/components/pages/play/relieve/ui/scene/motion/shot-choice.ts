import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from '../fullscreen-pass';
import { THREE } from '../three';

/** 1 if the picture looks more like the second one than the first. */
const CHOOSE = /* glsl */ `
precision highp float;
uniform sampler2D picture;
uniform sampler2D first;
uniform sampler2D second;
in vec2 vUv;
out vec4 color;
void main() {
  float toFirst = 0.0;
  float toSecond = 0.0;
  for (int y = 0; y < 9; y++) {
    for (int x = 0; x < 16; x++) {
      vec2 spot = (vec2(x, y) + 0.5) / vec2(16.0, 9.0);
      vec3 now = textureLod(picture, spot, 3.0).rgb;
      toFirst += distance(now, textureLod(first, spot, 3.0).rgb);
      toSecond += distance(now, textureLod(second, spot, 3.0).rgb);
    }
  }
  color = vec4(toSecond < toFirst ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}`;

/** Tells on which side of a change of shot a picture is. Never leaves the GPU. */
export class ShotChoice {
  private readonly answer: WebGLRenderTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private readonly uniforms = { picture: { value: null as Texture | null }, first: { value: null as Texture | null }, second: { value: null as Texture | null } };
  private readonly pass = new FullscreenPass(CHOOSE, this.uniforms);

  /** A single pixel with 0 for the first or 1 for the second, whichever the picture looks like. */
  choose(renderer: WebGLRenderer, picture: Texture, first: Texture, second: Texture): Texture {
    this.uniforms.picture.value = picture;
    this.uniforms.first.value = first;
    this.uniforms.second.value = second;
    this.pass.render(renderer, this.answer);
    return this.answer.texture;
  }

  dispose(): void {
    this.answer.dispose();
  }
}
