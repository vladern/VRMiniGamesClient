import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';

/** A see-through plate with a few centered lines of text. It only paints again when the text changes. */
export class TextPlate {
  readonly mesh: ThreeObject;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: ThreeObject;
  private written = '';

  constructor(T: Three, widthM: number, heightM: number, width: number, height: number) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new T.Mesh(new T.PlaneGeometry(widthM, heightM), material);
  }

  write(lines: readonly string[], color: string): void {
    const key = `${color}|${lines.join('\n')}`;
    if (key === this.written) return;
    this.written = key;
    const ink = this.canvas.getContext('2d');
    if (!ink) return;
    const { width, height } = this.canvas;
    const step = height / Math.max(1, lines.length);
    ink.clearRect(0, 0, width, height);
    ink.font = `700 ${Math.floor(Math.min(step * 0.8, 90))}px "Courier New", monospace`;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillStyle = color;
    lines.forEach((line, i) => ink.fillText(line, width / 2, step * (i + 0.5), width));
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
