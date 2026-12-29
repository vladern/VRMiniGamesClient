import { THREE } from '../three';

const [WIDTH, HEIGHT] = [512, 96];
const METRES = 0.42;

/** The name of somebody, over their head. */
export class NameTag {
  private readonly canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  private readonly texture = new THREE.CanvasTexture(this.canvas);
  private readonly material = new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, opacity: 0 });
  readonly sprite = new THREE.Sprite(this.material);
  private written = '';

  constructor() {
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.sprite.scale.set(METRES, (METRES * HEIGHT) / WIDTH, 1);
  }

  write(name: string): void {
    if (name === this.written) return;
    this.written = name;
    const context = this.canvas.getContext('2d')!;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.font = '600 44px Inter, system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const width = Math.min(WIDTH, context.measureText(name).width + 56);
    context.fillStyle = 'rgba(18, 20, 32, 0.85)';
    context.beginPath();
    context.roundRect((WIDTH - width) / 2, 8, width, HEIGHT - 16, 40);
    context.fill();
    context.fillStyle = '#f4f5f9';
    context.fillText(name, WIDTH / 2, HEIGHT / 2 + 2, WIDTH - 40);
    this.texture.needsUpdate = true;
  }

  setOpacity(opacity: number): void {
    this.material.opacity = opacity;
    this.sprite.visible = opacity > 0.01;
  }

  dispose(): void {
    this.texture.dispose();
    this.material.dispose();
  }
}
