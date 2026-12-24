import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { AMBER, CYAN, PINK } from '../palette.constants';

const AT = { y: 0.95, z: -6.2 };
const SIZE = { width: 1200, height: 400, wideM: 4.4 };
const GROW_S = 0.45;
const FONT = '"Lilita One", "Arial Black", sans-serif';

/** The sign of a new record, over the yard: neon letters in a dark plate with a frame, like the one on the cover. */
export class CheerPlate {
  readonly mesh: ThreeObject;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: ThreeObject;
  private written = '';
  private shownS = 0;

  constructor(T: Three) {
    this.canvas.width = SIZE.width;
    this.canvas.height = SIZE.height;
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    const look = { map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false };
    this.mesh = new T.Mesh(new T.PlaneGeometry(SIZE.wideM, (SIZE.wideM * SIZE.height) / SIZE.width), new T.MeshBasicMaterial(look));
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** `x` is where the player stands. */
  draw(lines: readonly string[], x: number, dt: number): void {
    this.mesh.visible = lines.length > 0;
    if (lines.length === 0) {
      this.shownS = 0;
      return;
    }
    this.shownS += dt;
    this.paint(lines);
    this.mesh.position.set(x, AT.y, AT.z);
    const t = Math.min(1, this.shownS / GROW_S);
    // A bit too big first, and then it breathes.
    this.mesh.scale.setScalar(t < 1 ? 1.12 * (1 - (1 - t) ** 3) : 1 + 0.12 * Math.exp(-(this.shownS - GROW_S) * 6) + 0.012 * Math.sin(this.shownS * 4));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }

  private paint([title, detail]: readonly string[]): void {
    const key = `${title}|${detail}`;
    const ink = this.canvas.getContext('2d');
    if (key === this.written || !ink) return;
    this.written = key;
    const { width, height } = SIZE;
    ink.clearRect(0, 0, width, height);
    ink.beginPath();
    ink.roundRect(28, 28, width - 56, height - 56, 26);
    ink.fillStyle = 'rgba(16, 12, 18, 0.86)';
    ink.fill();
    this.glow(ink, AMBER, 7, () => ink.stroke());
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = `118px ${FONT}`;
    const colors = ink.createLinearGradient(160, 0, width - 160, 0);
    colors.addColorStop(0, CYAN);
    colors.addColorStop(0.42, CYAN);
    colors.addColorStop(0.58, PINK);
    colors.addColorStop(1, PINK);
    this.glow(ink, colors, 6, () => ink.strokeText(title, width / 2, 158, width - 120));
    ink.font = `62px ${FONT}`;
    ink.fillStyle = '#fff1d8';
    ink.fillText(detail, width / 2, 292, width - 140);
    this.texture.needsUpdate = true;
  }

  /** A line of light: wide and faint first, then thin and nearly white. */
  private glow(ink: CanvasRenderingContext2D, color: string | CanvasGradient, line: number, trace: () => void): void {
    ink.lineJoin = 'round';
    ink.strokeStyle = color;
    for (const [wide, alpha] of [[5, 0.12], [3, 0.22], [1.5, 1]] as const) {
      ink.globalAlpha = alpha;
      ink.lineWidth = line * wide;
      trace();
    }
    ink.globalAlpha = 0.75;
    ink.strokeStyle = '#ffffff';
    ink.lineWidth = line * 0.4;
    trace();
    ink.globalAlpha = 1;
  }
}
