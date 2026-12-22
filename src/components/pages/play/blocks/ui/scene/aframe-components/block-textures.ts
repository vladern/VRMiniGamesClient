import type { RepeatingTexture, ThreeApi } from './tetris-aframe.types';

const SIZE = 64;
let neonBox: RepeatingTexture | null = null;
let gridCell: HTMLCanvasElement | null = null;

/** Grey cube face with a bright edge. */
export function neonBoxTexture(three: ThreeApi): RepeatingTexture | null {
  const canvas = neonBox ? null : paintCanvas((ctx) => {
    ctx.fillStyle = '#686868';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = '#a4a4a4';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 54, 54);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 58, 58);
  });
  if (canvas) neonBox = new three.CanvasTexture(canvas);
  return neonBox;
}

/** Grid lines repeated over a plane. */
export function gridTexture(three: ThreeApi, cols: number, rows: number): RepeatingTexture | null {
  gridCell ??= paintCanvas((ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, SIZE, 3);
    ctx.fillRect(0, 0, 3, SIZE);
  });
  if (!gridCell) return null;
  const texture = new three.CanvasTexture(gridCell);
  texture.wrapS = three.RepeatWrapping;
  texture.wrapT = three.RepeatWrapping;
  texture.repeat.set(cols, rows);
  return texture;
}

function paintCanvas(paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  paint(ctx);
  return canvas;
}
