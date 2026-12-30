import { describe, expect, it } from 'vitest';
import { BarFollower } from './bar-follower';
import type { GreyPicture } from './bars.types';
import { barsOfMoments } from './bars-of-moments';
import { LayoutGuesser } from './layout-guesser';
import { seeBars } from './see-bars';
import { shrinkGrey } from './shrink-grey';

const [WIDTH, HEIGHT] = [120, 100];
const draw = (value: (x: number, y: number) => number): GreyPicture => ({
  grey: Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => value(i % WIDTH, Math.floor(i / WIDTH))), width: WIDTH, height: HEIGHT,
});
const letterbox = (bar: number, value = 90): GreyPicture => draw((_, y) => (y < bar || y >= HEIGHT - bar ? 2 : value));

describe('seeBars', () => {
  it('finds the bars above and below, and one line more for the blurred edge', () => {
    expect(seeBars(letterbox(12), 'mono')).toEqual({ across: { size: 0, isSharp: true }, down: { size: 0.13, isSharp: true } });
  });

  it('finds the bars at the sides', () => {
    const { across, down } = seeBars(draw((x) => (x < 14 || x >= 106 ? 0 : 200)), 'mono');
    expect(across).toEqual({ size: 0.125, isSharp: true });
    expect(down!.size).toBe(0);
  });

  it('counts only what is black on both sides, so subtitles in a bar are safe', () => {
    const text = draw((x, y) => (y > 92 && y < 96 && x > 40 && x < 80 ? 255 : y < 12 || y >= 88 ? 0 : 90));
    expect(seeBars(text, 'mono').down!.size).toBeLessThan(0.06);
  });

  it('is not sure of the edge of a small lit thing, like the credits', () => {
    const credits = draw((x, y) => (x > 45 && x < 75 && y > 20 && y < 80 && y % 9 === 0 ? 255 : 0));
    const { across, down } = seeBars(credits, 'mono');
    expect(across?.isSharp ?? false).toBe(false);
    expect(down?.isSharp ?? false).toBe(false);
  });

  it('says nothing of a black picture', () => {
    expect(seeBars(draw(() => 0), 'mono')).toEqual({ across: null, down: null });
  });

  it('looks for them in each view of a 3D file', () => {
    const pair = draw((x) => (x % 60 < 6 || x % 60 >= 54 ? 0 : 120));
    expect(seeBars(pair, 'side-by-side').across!.size).toBeCloseTo(7 / 60);
  });
});

describe('barsOfMoments', () => {
  it('takes what is black all along, whatever a dark scene seems to say', () => {
    const moments = [letterbox(12), letterbox(30), letterbox(12), draw(() => 0)].map((picture) => seeBars(picture, 'mono'));
    expect(barsOfMoments(moments)).toEqual({ across: 0, down: 0.13 });
  });

  it('keeps the whole picture if it fills the frame at some moment', () => {
    expect(barsOfMoments([letterbox(12), letterbox(12), letterbox(0)].map((picture) => seeBars(picture, 'mono'))).down).toBe(0);
  });

  it('believes nothing from a single moment', () => {
    expect(barsOfMoments([seeBars(letterbox(12), 'mono')]).down).toBe(0);
    expect(barsOfMoments([]).down).toBe(0);
  });
});

describe('BarFollower', () => {
  const look = (follower: BarFollower, size: number, times: number, isSharp = true): number => {
    for (let i = 0; i < times; i++) follower.look({ size, isSharp });
    return follower.size;
  };

  it('believes a bar when several moments agree', () => {
    const follower = new BarFollower();
    expect(look(follower, 0.13, 4)).toBe(0);
    expect(look(follower, 0.13, 1)).toBe(0.13);
  });

  it('never leaves out something to see, and then takes longer to believe the bar again', () => {
    const follower = new BarFollower(0.13);
    expect(look(follower, 0, 1)).toBe(0);
    expect(look(follower, 0.13, 19)).toBe(0);
    expect(look(follower, 0.13, 1)).toBe(0.13);
  });

  it('stays large in a film that keeps changing', () => {
    const follower = new BarFollower(0.13);
    look(follower, 0, 1);
    look(follower, 0.13, 20);
    look(follower, 0, 1);
    expect(look(follower, 0.13, 100)).toBe(0);
  });

  it('is not moved by dark scenes nor by an edge that trembles', () => {
    const follower = new BarFollower(0.13);
    expect(look(follower, 0.3, 50, false)).toBe(0.13);
    expect(look(follower, 0.125, 50)).toBe(0.13);
    follower.look(null);
    expect(follower.size).toBe(0.13);
  });
});

describe('shrinkGrey', () => {
  it('averages what is inside the bars', () => {
    const small = shrinkGrey(letterbox(20), { across: 0, down: 0.2 }, 12, 6);
    expect([small.width, small.height, ...new Set(small.grey)]).toEqual([12, 6, 90]);
  });
});

describe('LayoutGuesser', () => {
  /** Soft spots without a pattern: waves look like themselves anywhere. */
  const spot = (x: number, y: number): number => Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5) % 1;
  const scene = (x: number, y: number, shot: number): number => {
    const [column, row] = [Math.floor(x / 5), Math.floor(y / 5) + shot * 100];
    const [a, b] = [(x / 5) % 1, (y / 5) % 1];
    const across = (line: number): number => spot(column, line) * (1 - a) + spot(column + 1, line) * a;
    return 20 + 210 * (across(row) * (1 - b) + across(row + 1) * b);
  };
  const guess = (value: (x: number, y: number, shot: number) => number, shots: number): unknown[] => {
    const guesser = new LayoutGuesser();
    return Array.from({ length: shots }, (_, shot) => guesser.look(draw((x, y) => value(x, y, shot)), { across: 0, down: 0 }));
  };

  it('knows a film with both views after a few different pictures', () => {
    const answers = guess((x, y, shot) => scene(x % 60, y, shot), 5);
    expect(answers.slice(0, 4).every((answer) => answer === null)).toBe(true);
    expect(answers[4]).toBe('side-by-side');
  });

  it('leaves a normal film alone', () => {
    const answers = guess(scene, 60);
    expect(answers.slice(0, 59).every((answer) => answer === null)).toBe(true);
    expect(answers[59]).toBe('mono');
  });

  it('learns nothing from a picture that stays', () => {
    expect(guess((x, y) => scene(x % 60, y, 1), 30).every((answer) => answer === null)).toBe(true);
  });
});
