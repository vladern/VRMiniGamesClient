import type { WebGLRenderTarget } from 'three';

/** three.js has this method for headset layers, but its types leave it out. */
export interface ExternalFramebuffers {
  setRenderTargetFramebuffer(target: WebGLRenderTarget, framebuffer: WebGLFramebuffer): void;
}

/** How a layer splits its picture between both eyes. */
export type FilmLayout = 'stereo-left-right' | 'stereo-top-bottom';

/** The size of the whole texture, which the types don't know yet. Older browsers leave it out. */
export interface TextureSize {
  colorTextureWidth?: number;
  colorTextureHeight?: number;
}
