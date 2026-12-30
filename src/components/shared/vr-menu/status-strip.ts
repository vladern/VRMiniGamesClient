import type { Three, ThreeObject } from '../aframe/three.types';
import { paintStrip } from './paint-strip';
import type { StripData, StripPlace } from './vr-menu.types';

const W = 1024;
const H = 104;

/** The strip of data, hung over the place where the game happens. */
export class StatusStrip {
  readonly mesh: ThreeObject;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: ThreeObject;
  private painted = '';

  constructor(T: Three, { x, y, z, widthM }: StripPlace, private readonly accent: string) {
    this.canvas.width = W;
    this.canvas.height = H;
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    const ink = new T.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    this.mesh = new T.Mesh(new T.PlaneGeometry(widthM, (widthM * H) / W), ink);
    this.mesh.name = 'status-strip';
    this.mesh.renderOrder = 8;
    this.mesh.position.set(x, y, z);
    this.mesh.lookAt(0, 1.6, 0);
  }

  show(data: StripData): void {
    const key = JSON.stringify(data);
    if (key === this.painted) return;
    this.painted = key;
    const ink = this.canvas.getContext('2d');
    if (!ink) return;
    ink.clearRect(0, 0, W, H);
    paintStrip(ink, data, this.accent, 0, 0, W, H);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
