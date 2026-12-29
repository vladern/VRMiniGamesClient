import type { WebGLRenderTarget } from 'three';

/** Missing in the types of three.js. */
export interface ExternalFramebuffers {
  setRenderTargetFramebuffer(target: WebGLRenderTarget, framebuffer: WebGLFramebuffer): void;
}

/** Missing in the types of WebXR. */
export interface TextureSize {
  colorTextureWidth?: number;
  colorTextureHeight?: number;
}
