import { describe, expect, it } from 'vitest';
import { detectLayout } from './detect-layout';
import { fitPicture } from './fit-picture';
import { halvesLikeness } from './halves-likeness';
import { unplayableAudio } from './unplayable-audio';
import { viewAspect } from './view-aspect';
import { viewParts } from './view-parts';

const film = { name: 'holiday.mp4', width: 1920, height: 1080, acrossLikeness: [0.2, 0.1, 0.4], downLikeness: [0.3, 0.1, 0.5] };

describe('detectLayout', () => {
  it('takes a normal film for what it is', () => {
    expect(detectLayout(film)).toBe('mono');
    expect(detectLayout({ ...film, name: 'Où est le tab.mp4' })).toBe('mono');
  });

  it('believes the name when the halves agree', () => {
    const alike = { acrossLikeness: [0.9, 0.8] };
    for (const name of ['Film.3D.HSBS.1080p.mkv', 'film h-sbs.mp4', 'Side by Side demo.mp4', 'film_sbs.mp4']) {
      expect(detectLayout({ ...film, ...alike, name })).toBe('side-by-side');
    }
    for (const name of ['Film.3D.Half-OU.mkv', 'film.HTAB.mp4', 'film 3D-TAB.mp4', 'top_and_bottom.mp4']) {
      expect(detectLayout({ ...film, downLikeness: [0.9], name })).toBe('over-under');
    }
  });

  it('is not fooled by a TV channel called SBS', () => {
    expect(detectLayout({ ...film, name: 'Show.E10.SBS.720p.mp4' })).toBe('mono');
  });

  it('believes the name alone when there was nothing to compare', () => {
    expect(detectLayout({ ...film, name: 'film.sbs.mp4', acrossLikeness: [], downLikeness: [] })).toBe('side-by-side');
  });

  it('sees it in the picture, but not from a single moment', () => {
    expect(detectLayout({ ...film, acrossLikeness: [0.98, 0.97, 0.99] })).toBe('side-by-side');
    expect(detectLayout({ ...film, downLikeness: [0.98, 0.97] })).toBe('over-under');
    expect(detectLayout({ ...film, acrossLikeness: [0.99] })).toBe('mono');
    expect(detectLayout({ ...film, acrossLikeness: [0.99, 0.5] })).toBe('mono');
  });

  it('knows a frame twice as wide as a film', () => {
    expect(detectLayout({ ...film, width: 3840, acrossLikeness: [0.8] })).toBe('side-by-side');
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
});

describe('halvesLikeness', () => {
  const picture = (value: (x: number, y: number) => number): number[] =>
    Array.from({ length: 16 * 8 }, (_, i) => value(i % 16, Math.floor(i / 16)));

  it('compares both halves', () => {
    const pair = picture((x, y) => (((x % 8) * 7 + y * 13) % 11) * 20);
    expect(halvesLikeness(pair, 16, 8, 'across')).toBeCloseTo(1);
    expect(halvesLikeness(pair, 16, 8, 'down')).toBeLessThan(0.9);
  });

  it('says nothing of a black picture', () => {
    expect(halvesLikeness(picture(() => 3), 16, 8, 'across')).toBeNull();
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
