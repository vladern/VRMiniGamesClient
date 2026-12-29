import type { Mesh } from 'three';
import { THREE } from './three';

const WIDTH = 768;
const LINE = 44;
const LINES = 8;

/** Small panel with the live figures, low in front of the seat. */
export class StatusPanel {
  readonly mesh: Mesh;
  private readonly canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: LINE * LINES + 40 });
  private readonly texture = new THREE.CanvasTexture(this.canvas);

  constructor() {
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, (0.9 * this.canvas.height) / WIDTH), new THREE.MeshBasicMaterial({ map: this.texture, depthTest: false }));
    // Over the seats, which would hide most of it.
    this.mesh.renderOrder = 10;
    this.mesh.position.set(0, 0.55, -1.15);
    this.mesh.rotation.x = -0.6;
  }

  write(lines: readonly string[]): void {
    const context = this.canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#0b0f16';
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    context.fillStyle = '#e8eef6';
    context.font = '30px system-ui, sans-serif';
    lines.slice(0, LINES).forEach((line, index) => context.fillText(line, 28, 52 + index * LINE, WIDTH - 56));
    this.texture.needsUpdate = true;
  }
}
