import type { IUniform, RawShaderMaterial, WebGLRenderTarget, WebGLRenderer } from 'three';
import { THREE } from './three';

const VERTEX = /* glsl */ `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Runs a fragment shader over a render target, also in the middle of an XR frame, or over the page if there is none. */
export class FullscreenPass {
  readonly material: RawShaderMaterial;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(fragmentShader: string, uniforms: Record<string, IUniform>, transparent = false) {
    this.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader, uniforms, transparent, depthTest: false, depthWrite: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null, layer = 0): void {
    const { xr, autoClear } = renderer;
    const xrEnabled = xr.enabled;
    const previous = renderer.getRenderTarget();
    xr.enabled = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(target, layer);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(previous);
    renderer.autoClear = autoClear;
    xr.enabled = xrEnabled;
  }
}
