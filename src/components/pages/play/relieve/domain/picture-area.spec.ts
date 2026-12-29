import { describe, expect, it } from 'vitest';
import { BarWatcher } from './bar-watcher';
import { fillFrame } from './fill-frame';
import { WHOLE_FRAME, pictureArea } from './picture-area';

const WIDTH = 20;
const HEIGHT = 10;
const BLACK = [-2.12, -2.04, -1.8];

/** A picture that is lit only where `isLit` says. */
const picture = (isLit: (x: number, y: number) => boolean): Float32Array =>
  Float32Array.from({ length: WIDTH * HEIGHT * 3 }, (_, i) => {
    const spot = i % (WIDTH * HEIGHT);
    return isLit(spot % WIDTH, Math.floor(spot / WIDTH)) ? 0.5 : BLACK[Math.floor(i / (WIDTH * HEIGHT))];
  });
const wide = picture((_, y) => y >= 1 && y < 9);
const full = picture(() => true);

describe('pictureArea', () => {
  it('leaves out the bars above and below, or at the sides', () => {
    const { top, height, width } = pictureArea(wide, WIDTH, HEIGHT);
    expect([top, height, width].map((value) => +value.toFixed(3))).toEqual([0.2, 0.6, 1]);
    expect(pictureArea(picture((x) => x >= 3 && x < 17), WIDTH, HEIGHT)).toMatchObject({ left: 0.2, top: 0, height: 1 });
  });

  it('takes it all when there are no bars or it is a dark scene', () => {
    for (const isLit of [() => true, () => false, (x: number, y: number) => x === 10 && y === 5, (_: number, y: number) => y > 3]) {
      expect(pictureArea(picture(isLit), WIDTH, HEIGHT)).toEqual(WHOLE_FRAME);
    }
  });
});

describe('BarWatcher', () => {
  it('believes the first picture, and after that only what lasts', () => {
    const bars = new BarWatcher();
    expect(bars.look(full, WIDTH, HEIGHT)).toEqual(WHOLE_FRAME);
    expect([1, 2, 3].map(() => bars.look(wide, WIDTH, HEIGHT).top > 0)).toEqual([false, false, true]);
    expect(new BarWatcher().look(wide, WIDTH, HEIGHT).top).toBeGreaterThan(0);
  });

  it('looks at the whole frame as soon as there is something in it', () => {
    const bars = new BarWatcher();
    bars.look(wide, WIDTH, HEIGHT);
    expect(bars.look(full, WIDTH, HEIGHT)).toEqual(WHOLE_FRAME);
  });
});

describe('fillFrame', () => {
  it('puts the map between the bars, and stretches its edge over them', () => {
    const map = Uint8Array.from({ length: 16 }, (_, i) => Math.floor(i / 2) * 10);
    const out = fillFrame(map, 2, 8, { left: 0, top: 0.25, width: 1, height: 0.5 });
    const rows = Array.from({ length: 8 }, (_, y) => out[y * 2]);
    expect(rows).toEqual([0, 0, 5, 25, 45, 65, 70, 70]);
    expect(fillFrame(map, 2, 8, WHOLE_FRAME)).toBe(map);
  });
});
