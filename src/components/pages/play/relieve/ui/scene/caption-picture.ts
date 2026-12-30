import type { CaptionBox } from './film-view.types';
import { THREE } from './three';

/** The canvas is as wide as the picture, so that is how sharp the letters are. */
const WIDTH = 1536;
const HEIGHT = 512;
const LINE_HEIGHT = 1.3;
/** From the bottom of the picture. */
const RISE = 0.05;

/** Subtitles, ready to be laid over the picture. */
export class CaptionPicture implements CaptionBox {
  box: CaptionBox['box'] = [0, 0, 0, 0];
  /** Goes up when they change. */
  version = 0;
  private readonly canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  readonly texture = new THREE.CanvasTexture(this.canvas);
  private text = '';
  private aspect = 0;

  write(text: string, aspect: number): void {
    if (text === this.text && (!text || aspect === this.aspect)) return;
    this.text = text;
    this.aspect = aspect;
    this.version++;
    if (!text) {
      this.box = [0, 0, 0, 0];
      return;
    }
    const pictureHeight = WIDTH / aspect;
    const size = Math.round(Math.min(pictureHeight * 0.052, WIDTH * 0.06));
    const context = this.canvas.getContext('2d')!;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.font = `600 ${size}px Inter, system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.lineJoin = 'round';
    context.lineWidth = size * 0.2;
    context.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    context.fillStyle = '#fff';
    const lines = text.split('\n').flatMap((line) => this.wrap(context, line));
    const most = Math.floor(HEIGHT / (size * LINE_HEIGHT));
    lines.slice(-most).reverse().forEach((line, index) => {
      const y = HEIGHT - size * 0.2 - index * size * LINE_HEIGHT;
      context.strokeText(line, WIDTH / 2, y);
      context.fillText(line, WIDTH / 2, y);
    });
    this.texture.needsUpdate = true;
    this.box = [0, RISE, 1, RISE + HEIGHT / pictureHeight];
  }

  dispose(): void {
    this.texture.dispose();
  }

  private wrap(context: CanvasRenderingContext2D, line: string): string[] {
    const lines: string[] = [];
    let current = '';
    for (const word of line.split(' ')) {
      const longer = current ? `${current} ${word}` : word;
      if (current && context.measureText(longer).width > WIDTH * 0.9) {
        lines.push(current);
        current = word;
      } else {
        current = longer;
      }
    }
    return [...lines, current];
  }
}
