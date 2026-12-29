import type { WebGLRenderTarget } from 'three';

/** three.js has this method for headset layers, but its types leave it out. */
export interface ExternalFramebuffers {
  setRenderTargetFramebuffer(target: WebGLRenderTarget, framebuffer: WebGLFramebuffer): void;
}
