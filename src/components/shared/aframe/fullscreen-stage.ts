import type { AframeScene } from './aframe.types';

/** A-Frame puts only its canvas on the full screen. With this the whole stage goes, so the texts over the canvas stay on it. */
export function fullscreenStage(scene: AframeScene, stage: HTMLElement | null): void {
  const { canvas } = scene;
  if (!canvas || !stage?.requestFullscreen) return;
  canvas.requestFullscreen = (options) => stage.requestFullscreen(options);
}
