import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

const WIDTH = 32;
const HEIGHT = 18;

const SHRINK = /* glsl */ `
precision highp float;
uniform sampler2D source;
in vec2 vUv;
out vec4 color;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 6; y++) {
    for (int x = 0; x < 6; x++) sum += texture(source, vUv + (vec2(x, y) - 2.5) / 6.0 / vec2(${WIDTH}, ${HEIGHT})).rgb;
  }
  color = vec4(sum / 36.0, 1.0);
}`;

/** Reads a tiny copy of a frame from the GPU, without making it wait. */
export class FrameGlance {
  private readonly upload = new THREE.VideoFrameTexture();
  private readonly shrink = new FullscreenPass(SHRINK, { source: { value: this.upload } });
  private readonly target: WebGLRenderTarget = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { depthBuffer: false });

  /** The last frame that was looked at, whole. */
  get picture(): Texture {
    return this.upload;
  }

  /** Four bytes per pixel. */
  async take(renderer: WebGLRenderer, frame: VideoFrame): Promise<Uint8Array> {
    this.upload.setFrame(frame);
    this.shrink.render(renderer, this.target);
    const picture = new Uint8Array(WIDTH * HEIGHT * 4);
    const reading = renderer.readRenderTargetPixelsAsync(this.target, 0, 0, WIDTH, HEIGHT, picture);
    // three.js leaves its buffer in place while it waits, and nobody else could read pixels meanwhile.
    const gl = renderer.getContext() as WebGL2RenderingContext;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    await reading;
    return picture;
  }

  dispose(): void {
    this.upload.dispose();
    this.target.dispose();
  }
}
