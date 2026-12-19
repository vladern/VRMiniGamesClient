import type { CanvasStar } from './ablast-canvas-renderer.types';

export function lcg(s: number): number {
  return ((s * 1664525) + 1013904223) >>> 0;
}

export function createStarfield(count: number, width: number, height: number, seed = 7): CanvasStar[] {
  if (count <= 0) return [];
  const stars: CanvasStar[] = [];
  let s = seed >>> 0;
  const rnd = (): number => {
    s = lcg(s);
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd() * width, y: rnd() * height * 0.55, r: 0.4 + rnd() * 1.2, a: 0.25 + rnd() * 0.75 });
  }
  return stars;
}
