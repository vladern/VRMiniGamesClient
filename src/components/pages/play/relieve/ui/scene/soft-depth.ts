import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

/** Reads 13 places in a row, up to two pixels apart: farther, what is thin would leave stripes. */
const SOFTEN = /* glsl */ `
precision highp float;
uniform sampler2D source;
uniform vec2 way;
uniform float pull;
uniform float contrast;
in vec2 vUv;
out vec4 color;
void main() {
  float sum = 0.0;
  float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float far = float(i) / 2.4;
    float depth = texture(source, vUv + way * float(i)).r;
    float weight = exp(pull * depth - far * far / 2.0);
    sum += depth * weight;
    total += weight;
  }
  color = vec4(pow(sum / total, contrast), 0.0, 0.0, 1.0);
}`;

/** Pixels between reads. Things only move sideways, so softening more up and down keeps what is upright straight. */
const STEP = { across: 1.1, down: 2.0 };
/** How much more near things count than what is behind them. */
const PULL = { across: 6.0, down: 4.0 };
/** Above 1 the ground and what is far go farther back, and who is in front stands out. */
const CONTRAST = 1.5;

/**
 * Softens the depth before the picture is moved with it. Where depth has a hard edge, the outline of a thing is cut a bit
 * here and a bit there, never twice in the same place, and in motion it bends and trembles. Near things win over what is
 * behind them, so they keep all their depth and their shape, and what stretches is the background next to them.
 */
export class SoftDepth {
  private readonly across: WebGLRenderTarget;
  /** The one done last and the one before it, which may still be on show. */
  private done: WebGLRenderTarget;
  private spare: WebGLRenderTarget;
  private readonly uniforms = { source: { value: null as Texture | null }, way: { value: [0, 0] }, pull: { value: 0 }, contrast: { value: 1 } };
  private readonly pass = new FullscreenPass(SOFTEN, this.uniforms);

  constructor(private readonly width: number, private readonly height: number) {
    const target = (): WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.across = target();
    this.done = target();
    this.spare = target();
  }

  get texture(): Texture {
    return this.done.texture;
  }

  soften(renderer: WebGLRenderer, depth: Texture): void {
    [this.done, this.spare] = [this.spare, this.done];
    this.run(renderer, depth, [STEP.across / this.width, 0], PULL.across, 1, this.across);
    this.run(renderer, this.across.texture, [0, STEP.down / this.height], PULL.down, CONTRAST, this.done);
  }

  dispose(): void {
    this.across.dispose();
    this.done.dispose();
    this.spare.dispose();
  }

  private run(renderer: WebGLRenderer, source: Texture, way: [number, number], pull: number, contrast: number, target: WebGLRenderTarget): void {
    const { uniforms } = this;
    uniforms.source.value = source;
    uniforms.way.value = way;
    uniforms.pull.value = pull;
    uniforms.contrast.value = contrast;
    this.pass.render(renderer, target);
  }
}
