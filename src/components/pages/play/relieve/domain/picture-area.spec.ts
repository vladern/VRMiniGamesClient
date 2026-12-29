import { describe, expect, it } from 'vitest';
import { crop } from './crop';
import { pictureArea } from './picture-area';

const WIDTH = 20;
const HEIGHT = 10;
const BLACK = [-2.12, -2.04, -1.8];

/** A picture that is lit only where `isLit` says. */
const picture = (isLit: (x: number, y: number) => boolean): Float32Array =>
  Float32Array.from({ length: WIDTH * HEIGHT * 3 }, (_, i) => {
    const spot = i % (WIDTH * HEIGHT);
    return isLit(spot % WIDTH, Math.floor(spot / WIDTH)) ? 0.5 : BLACK[Math.floor(i / (WIDTH * HEIGHT))];
  });

describe('pictureArea', () => {
  it('leaves out the bars above and below, or at the sides', () => {
    expect(pictureArea(picture((_, y) => y >= 1 && y < 9), WIDTH, HEIGHT)).toEqual({ left: 0, top: 1, width: 20, height: 8 });
    expect(pictureArea(picture((x) => x >= 3 && x < 17), WIDTH, HEIGHT)).toEqual({ left: 3, top: 0, width: 14, height: 10 });
  });

  it('takes it all when there are no bars or everything is dark', () => {
    const all = { left: 0, top: 0, width: 20, height: 10 };
    expect(pictureArea(picture(() => true), WIDTH, HEIGHT)).toEqual(all);
    expect(pictureArea(picture(() => false), WIDTH, HEIGHT)).toEqual(all);
    expect(pictureArea(picture((x, y) => x === 10 && y === 5), WIDTH, HEIGHT)).toEqual(all);
  });
});

describe('crop', () => {
  it('takes the values inside the area', () => {
    const map = Float32Array.from({ length: 12 }, (_, i) => i);
    expect([...crop(map, 4, { left: 1, top: 1, width: 2, height: 2 })]).toEqual([5, 6, 9, 10]);
  });
});
