import type { WebGLRenderTarget } from 'three';
import { THREE } from '../three';

/** Size of the copies in which movement is looked for: enough to tell a hand from an arm, and quick to compare. */
export const SMALL = { width: 160, height: 90 } as const;

/** A small copy of a picture, with even smaller ones of it. */
export const smallPicture = (): WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(SMALL.width, SMALL.height, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });

/** Shrinks with 16 samples per pixel: with fewer, thin things would come and go. */
export const SHRINK = /* glsl */ `
precision highp float;
uniform sampler2D source;
in vec2 vUv;
out vec4 color;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y++) {
    for (int x = 0; x < 4; x++) sum += textureLod(source, vUv + (vec2(x, y) - 1.5) / 4.0 / vec2(${SMALL.width}, ${SMALL.height}), 0.0).rgb;
  }
  color = vec4(sum / 16.0, 1.0);
}`;
