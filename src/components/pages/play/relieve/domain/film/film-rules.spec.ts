import { describe, expect, it } from 'vitest';
import { detectLayout } from './detect-layout';
import { fitPicture } from './fit-picture';
import { halvesLikeness } from './halves-likeness';
import { isDoubtful } from './is-doubtful';
import { trueSize } from './true-size';
import { unplayableAudio } from './unplayable-audio';
import { viewAspect } from './view-aspect';
import { viewParts } from './view-parts';

const film = { name: 'holiday.mp4', width: 1920, height: 1080, likeness: { across: [0.2, 0.1, 0.4], down: [0.3, 0.1, 0.5] } };

describe('detectLayout', () => {
  it('takes a normal film for what it is', () => {
    expect(detectLayout(film)).toBe('mono');
    expect(detectLayout({ ...film, name: 'Où est le tab.mp4' })).toBe('mono');
  });

  it('believes the name when the halves agree', () => {
    const alike = { likeness: { across: [0.7, 0.8], down: [0.1, 0.2] } };
    for (const name of ['Film.3D.HSBS.1080p.mkv', 'film h-sbs.mp4', 'Side by Side demo.mp4', 'film_sbs.mp4']) {
      expect(detectLayout({ ...film, ...alike, name })).toBe('side-by-side');
    }
    for (const name of ['Film.3D.Half-OU.mkv', 'film.HTAB.mp4', 'film 3D-TAB.mp4', 'top_and_bottom.mp4']) {
      expect(detectLayout({ ...film, likeness: { across: [0.1], down: [0.7] }, name })).toBe('over-under');
    }
  });

  it('is not fooled by a TV channel called SBS', () => {
    expect(detectLayout({ ...film, name: 'Show.E10.SBS.720p.mp4' })).toBe('mono');
  });

  it('believes the name alone when there was nothing to compare', () => {
    const likeness = { across: [], down: [] };
    for (const name of ['film.hsbs.mp4', 'Film 3D SBS.mkv', 'side by side.mp4']) expect(detectLayout({ ...film, name, likeness })).toBe('side-by-side');
    expect(detectLayout({ ...film, name: 'Show.E10.SBS.720p.mp4', likeness })).toBe('mono');
  });

  it('sees it in the picture, but not from a single moment', () => {
    const [alike, apart] = [[0.89, 0.97, 0.96], [0.1, 0.2, 0.3]];
    expect(detectLayout({ ...film, likeness: { across: alike, down: apart } })).toBe('side-by-side');
    expect(detectLayout({ ...film, likeness: { across: apart, down: alike } })).toBe('over-under');
    expect(detectLayout({ ...film, likeness: { across: [0.99, 0.99], down: apart } })).toBe('mono');
    expect(detectLayout({ ...film, likeness: { across: [0.99, 0.98, 0.5], down: apart } })).toBe('mono');
    expect(detectLayout({ ...film, likeness: { across: [0.7, 0.72, 0.68], down: apart } })).toBe('mono');
    // One odd moment in a longer look, such as a title.
    expect(detectLayout({ ...film, likeness: { across: [0.9, 0.3, 0.88, 0.95, 0.91, 0.86], down: apart } })).toBe('side-by-side');
  });

  it('knows a frame twice as wide as a film', () => {
    expect(detectLayout({ ...film, width: 3840, likeness: { across: [0.8], down: [0.1] } })).toBe('side-by-side');
  });
});

describe('isDoubtful', () => {
  it('asks for more moments only when they could change the answer', () => {
    expect(isDoubtful({ across: [0.4, 0.3, 0.5], down: [0.2, 0.4, 0.3] })).toBe(false);
    expect(isDoubtful({ across: [0.7, 0.9, 0.5], down: [0.2, 0.4, 0.3] })).toBe(true);
    expect(isDoubtful({ across: [0.4], down: [0.2] })).toBe(true);
  });
});

describe('views of a 3D file', () => {
  it('gives each eye its half, the left one on the left or on top', () => {
    expect(viewParts('side-by-side').map(({ x }) => x)).toEqual([0, 0.5]);
    expect(viewParts('over-under').map(({ y }) => y)).toEqual([0.5, 0]);
    expect(viewParts('mono')[0]).toEqual(viewParts('mono')[1]);
  });

  it('works out the proportions, squeezed or whole', () => {
    expect(viewAspect('side-by-side', 1920, 1080)).toBeCloseTo(16 / 9);
    expect(viewAspect('side-by-side', 3840, 1080)).toBeCloseTo(16 / 9);
    expect(viewAspect('over-under', 1920, 1080)).toBeCloseTo(16 / 9);
    expect(viewAspect('over-under', 1920, 2160)).toBeCloseTo(16 / 9);
    expect(viewAspect('mono', 1080, 1920)).toBeCloseTo(9 / 16);
  });

  it('leaves the bars out of the proportions', () => {
    const wide = { across: 0, down: 0.128 };
    expect(viewAspect('mono', 1920, 1080, wide)).toBeCloseTo(2.39, 2);
    expect(viewAspect('mono', 1920, 1080, { across: 0.125, down: 0 })).toBeCloseTo(4 / 3);
    // Squeezed to half, whole in a frame twice as wide, and whole with bars in a normal frame.
    expect(viewAspect('side-by-side', 1920, 1080, wide)).toBeCloseTo(2.39, 2);
    expect(viewAspect('side-by-side', 3840, 1080, wide)).toBeCloseTo(2.39, 2);
    expect(viewAspect('side-by-side', 1920, 1080, { across: 0, down: 0.25 })).toBeCloseTo(16 / 9);
    expect(viewAspect('over-under', 1920, 2160, wide)).toBeCloseTo(2.39, 2);
  });

  it('leaves the bars out of each view', () => {
    const [left, right] = viewParts('side-by-side', { across: 0.1, down: 0.2 });
    expect(left).toEqual({ width: 0.4, height: expect.closeTo(0.6), x: 0.05, y: 0.2 });
    expect(right.x).toBeCloseTo(0.55);
  });
});

describe('trueSize', () => {
  const size = (width: number, height: number) => ({ width, height });

  it('pays no attention to a label that would stretch a wide film', () => {
    expect(trueSize(size(1920, 800), size(1920, 1080))).toEqual(size(1920, 800));
    expect(trueSize(size(3840, 1600), size(2844, 1600))).toEqual(size(3840, 1600));
  });

  it('believes the label of everything else', () => {
    // A DVD, old cameras, a film as it should be, and two whole views in one frame.
    for (const [pixels, labelled] of [[size(720, 576), size(1024, 576)], [size(1440, 1080), size(1920, 1080)], [size(1920, 800), size(1920, 804)], [size(3840, 1080), size(1920, 1080)]]) {
      expect(trueSize(pixels, labelled)).toEqual(labelled);
    }
  });
});

describe('halvesLikeness', () => {
  const picture = (value: (x: number, y: number) => number) => ({ grey: Uint8Array.from({ length: 192 * 108 }, (_, i) => value(i % 192, Math.floor(i / 192))), width: 192, height: 108 });
  /** Soft spots without a pattern: waves look like themselves anywhere. */
  const spot = (x: number, y: number): number => Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5) % 1;
  const scene = (x: number, y: number): number => {
    const [column, row] = [Math.floor(x / 5), Math.floor(y / 5)];
    const [a, b] = [(x / 5) % 1, (y / 5) % 1];
    const across = (line: number): number => spot(column, line) * (1 - a) + spot(column + 1, line) * a;
    return 20 + 210 * (across(row) * (1 - b) + across(row + 1) * b);
  };

  it('compares both halves', () => {
    const pair = picture((x, y) => scene(x % 96, y));
    expect(halvesLikeness(pair, 'across')).toBeCloseTo(1);
    expect(halvesLikeness(pair, 'down')).toBeLessThan(0.8);
  });

  it('allows for what is not in the same place in both views', () => {
    expect(halvesLikeness(picture((x, y) => (x < 96 ? scene(x, y) : scene(x - 96 + (y < 48 ? 6 : -6), y))), 'across')).toBeCloseTo(1);
  });

  it('says nothing of a black picture', () => {
    expect(halvesLikeness(picture(() => 3), 'across')).toBeNull();
  });
});

describe('fitPicture', () => {
  it('leaves bands where the picture does not reach', () => {
    expect(fitPicture(16 / 9, 2.39)).toEqual([1, expect.closeTo(0.744, 3)]);
    expect(fitPicture(16 / 9, 9 / 16)).toEqual([expect.closeTo(0.316, 3), 1]);
  });
});

describe('unplayableAudio', () => {
  const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

  it('names a soundtrack that would stay silent', () => {
    expect(unplayableAudio(bytes('..stsd..avc1..stsd..ac-3..'))).toBe('Dolby Digital (AC3)');
    expect(unplayableAudio(bytes('V_MPEG4 A_DTS'))).toBe('DTS');
  });

  it('keeps quiet if there is another one, or none', () => {
    expect(unplayableAudio(bytes('ac-3 mp4a'))).toBeNull();
    expect(unplayableAudio(bytes('avc1'))).toBeNull();
  });
});
