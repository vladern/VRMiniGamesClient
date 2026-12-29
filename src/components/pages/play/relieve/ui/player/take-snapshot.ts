import type { Texture, WebGLRenderer } from 'three';
import type { ViewPart } from '../../domain/film/frame-layout.types';
import { FullscreenPass } from '../scene/fullscreen-pass';
import { THREE } from '../scene/three';

const WIDTH = 480;
const COPY = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform vec4 part;
in vec2 vUv;
out vec4 color;
// Rows of pixels go down in a picture and up in the graphics chip.
void main() { color = vec4(texture(image, vec2(vUv.x, 1.0 - vUv.y) * part.xy + part.zw).rgb, 1.0); }`;

/** Copies the film as it is now, in 2D and small. The pixels are read at once, so the film can close right after. */
export function takeSnapshot(renderer: WebGLRenderer, image: Texture, { x, y, width, height }: ViewPart, aspect: number): Promise<Blob | null> {
  const size = { width: WIDTH, height: Math.round(WIDTH / aspect) };
  const target = new THREE.WebGLRenderTarget(size.width, size.height, { depthBuffer: false });
  const pass = new FullscreenPass(COPY, { image: { value: image }, part: { value: new THREE.Vector4(width, height, x, y) } });
  const pixels = new Uint8ClampedArray(size.width * size.height * 4);
  pass.render(renderer, target);
  renderer.readRenderTargetPixels(target, 0, 0, size.width, size.height, pixels);
  target.dispose();
  pass.material.dispose();
  const canvas = Object.assign(document.createElement('canvas'), size);
  canvas.getContext('2d')!.putImageData(new ImageData(pixels, size.width, size.height), 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.75));
}
