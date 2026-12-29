import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';

/** On the page, both eyes side by side, to check the relief without a headset. */
export function renderPage(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
  const canvas = renderer.domElement;
  const { clientWidth, clientHeight } = canvas;
  if (canvas.width !== clientWidth || canvas.height !== clientHeight) renderer.setSize(clientWidth, clientHeight, false);
  camera.aspect = clientWidth / 2 / Math.max(1, clientHeight);
  camera.updateProjectionMatrix();
  renderer.setScissorTest(true);
  for (const eye of [0, 1]) {
    const x = (eye * clientWidth) / 2;
    camera.layers.set(0);
    camera.layers.enable(eye + 1);
    renderer.setViewport(x, 0, clientWidth / 2, clientHeight);
    renderer.setScissor(x, 0, clientWidth / 2, clientHeight);
    renderer.render(scene, camera);
  }
  renderer.setScissorTest(false);
  camera.layers.set(0);
}
