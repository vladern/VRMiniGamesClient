import type { ScreenShape } from '../../../domain/room/screen-shape.types';
import type { LoadingCard } from '../../../domain/watched/loading-card.types';
import { THREE } from '../three';
import { SIGN_SIZE, paintLoading } from './paint-loading';

/** Share of the screen it takes at most. */
const SPAN = { width: 0.84, height: 0.84 };
/** Metres in front of the middle of the screen, whose sides bend towards the seats. */
const GAP = 0.6;

/** Hangs in front of the cinema screen while the film can't start: how far it is, how long is left and what to do. */
export class LoadingSign {
  private readonly canvas = Object.assign(document.createElement('canvas'), SIGN_SIZE);
  private readonly context = this.canvas.getContext('2d')!;
  private readonly texture = new THREE.CanvasTexture(this.canvas);
  private readonly material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false });
  readonly mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
  private shown = '';

  constructor() {
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.mesh.visible = false;
    // Over the hole the film is seen through, and under the panel.
    this.mesh.renderOrder = 1;
  }

  setShape({ width, height, centerY, z }: ScreenShape): void {
    const ratio = SIGN_SIZE.width / SIGN_SIZE.height;
    const across = Math.min(width * SPAN.width, height * SPAN.height * ratio);
    this.mesh.scale.set(across, across / ratio, 1);
    this.mesh.position.set(0, centerY, z + GAP);
  }

  /** Null takes it away. `light` goes down to 0 while the viewer changes seats. */
  show(card: LoadingCard | null, light: number): void {
    this.mesh.visible = card !== null;
    if (!card) return;
    this.material.color.setScalar(light);
    const shown = JSON.stringify(card);
    if (shown === this.shown) return;
    this.shown = shown;
    paintLoading(this.context, card);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
