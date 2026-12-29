import type { WebGLArrayRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from '../fullscreen-pass';
import { THREE } from '../three';
import { SURFACE_FRAGMENT } from './surface-shader';

const SIDE = 1024;
const LAYERS = 5;

/** The materials of the room, drawn by the graphics chip itself. It takes a moment, once. */
export function drawSurfaces(renderer: WebGLRenderer): WebGLArrayRenderTarget {
  const target = new THREE.WebGLArrayRenderTarget(SIDE, SIDE, LAYERS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const { texture } = target;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  const layer = { value: 0 };
  const pass = new FullscreenPass(SURFACE_FRAGMENT, { layer });
  for (; layer.value < LAYERS; layer.value++) pass.render(renderer, target, layer.value);
  pass.material.dispose();
  return target;
}
