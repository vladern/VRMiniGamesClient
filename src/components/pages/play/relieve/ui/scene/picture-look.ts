import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import type { GreyPicture } from '../../domain/film/bars.types';
import { LOOK_SIZE } from './look-size';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

const { width: WIDTH, height: HEIGHT } = LOOK_SIZE;

const GREY = /* glsl */ `
precision highp float;
uniform sampler2D source;
in vec2 vUv;
out vec4 color;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y++) {
    for (int x = 0; x < 4; x++) sum += texture(source, vUv + (vec2(x, y) - 1.5) / 4.0 / vec2(${WIDTH}, ${HEIGHT})).rgb;
  }
  color = vec4(vec3(dot(sum / 16.0, vec3(0.3, 0.59, 0.11))), 1.0);
}`;

/** Reads a small grey copy of a picture from the graphics chip, without making it wait. */
export class PictureLook {
  private readonly uniforms = { source: { value: null as Texture | null } };
  private readonly pass = new FullscreenPass(GREY, this.uniforms);
  private readonly target: WebGLRenderTarget = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { depthBuffer: false });
  private readonly pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  isBusy = false;

  async take(renderer: WebGLRenderer, picture: Texture): Promise<GreyPicture> {
    const { pixels, target } = this;
    this.isBusy = true;
    try {
      this.uniforms.source.value = picture;
      this.pass.render(renderer, target);
      const reading = renderer.readRenderTargetPixelsAsync(target, 0, 0, WIDTH, HEIGHT, pixels);
      // three.js leaves its buffer in place while it waits, and nobody else could read pixels meanwhile.
      const gl = renderer.getContext() as WebGL2RenderingContext;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      await reading;
      return { grey: Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => pixels[i * 4]), width: WIDTH, height: HEIGHT };
    } finally {
      this.isBusy = false;
    }
  }

  dispose(): void {
    this.target.dispose();
    this.pass.material.dispose();
  }
}
