import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

/** With the usual softness it reads between every two pixels, so 13 reads cover 25. */
const SOFTEN = /* glsl */ `
precision highp float;
uniform sampler2D source;
uniform vec2 way;
in vec2 vUv;
out vec4 color;
const float SPREAD = 4.5;
void main() {
  float sum = 0.0;
  float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float far = float(i) * 2.0;
    float weight = exp(-far * far / (2.0 * SPREAD * SPREAD));
    sum += texture(source, vUv + way * far).r * weight;
    total += weight;
  }
  color = vec4(sum / total, 0.0, 0.0, 1.0);
}`;

/** Things only move sideways, so softening up and down keeps what is upright straight without blurring its edge. */
const TALLER = 1.5;

/**
 * Softens the depth before the picture is moved with it. Where depth has a hard edge, the outline of a thing is cut a bit
 * here and a bit there, never twice in the same place, and in motion it bends and trembles. With a soft one the picture
 * stretches a little around it and stays straight.
 */
export class SoftDepth {
  /** How many times softer than usual. */
  amount = 1;
  private readonly across: WebGLRenderTarget;
  private readonly done: WebGLRenderTarget;
  private readonly uniforms = { source: { value: null as Texture | null }, way: { value: [0, 0] } };
  private readonly pass = new FullscreenPass(SOFTEN, this.uniforms);

  constructor(private readonly width: number, private readonly height: number) {
    const target = (): WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.across = target();
    this.done = target();
  }

  get texture(): Texture {
    return this.done.texture;
  }

  soften(renderer: WebGLRenderer, depth: Texture): void {
    this.uniforms.source.value = depth;
    this.uniforms.way.value = [this.amount / this.width, 0];
    this.pass.render(renderer, this.across);
    this.uniforms.source.value = this.across.texture;
    this.uniforms.way.value = [0, (this.amount * TALLER) / this.height];
    this.pass.render(renderer, this.done);
  }

  dispose(): void {
    this.across.dispose();
    this.done.dispose();
  }
}
