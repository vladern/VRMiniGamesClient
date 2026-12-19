import { seededRandom } from '../../../../../../../shared/utils/seeded-random';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

const LIGHTS = ['#ffd27a', '#9bf6ff', '#ff8fc7', '#fff1c1'];

/** Dark wall with some lit windows, shared by every building. */
export function windowTexture(three: Three): ThreeObject {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, 64, 256);
  const random = seededRandom(21);
  for (let y = 4; y < 252; y += 8) {
    for (let x = 4; x < 60; x += 7) {
      if (random() >= 0.42) continue;
      ctx.fillStyle = LIGHTS[Math.floor(random() * LIGHTS.length)];
      ctx.globalAlpha = 0.45 + random() * 0.55;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const texture = new three.CanvasTexture(canvas);
  texture.wrapS = three.RepeatWrapping;
  texture.wrapT = three.RepeatWrapping;
  texture.repeat.set(2, 3);
  texture.colorSpace = three.SRGBColorSpace;
  return texture;
}
