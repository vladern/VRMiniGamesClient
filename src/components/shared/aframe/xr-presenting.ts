import type { AframeScene } from './aframe.types';

/** True in a real XR session and also in A-Frame's desktop fullscreen fallback. */
export function isImmersive(scene: AframeScene | undefined): boolean {
  return Boolean(scene?.is?.('vr-mode') || scene?.renderer?.xr?.isPresenting);
}

/** True only while a headset is presenting. */
export function isXrPresenting(scene: AframeScene | undefined): boolean {
  return Boolean(scene?.renderer?.xr?.isPresenting);
}
