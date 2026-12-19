import { describe, expect, it } from 'vitest';
import { nextSlideId, shouldAutoAdvance } from './hub-carousel';
import type { CarouselState } from './hub-carousel.types';

describe('nextSlideId', () => {
  const ids = ['neon-tetris', 'cyber-pong', 'a-blast'];

  it('moves forward and loops', () => {
    expect(nextSlideId(ids, 'neon-tetris')).toBe('cyber-pong');
    expect(nextSlideId(ids, 'cyber-pong')).toBe('a-blast');
    expect(nextSlideId(ids, 'a-blast')).toBe('neon-tetris');
  });

  it('starts over from an unknown id and survives an empty list', () => {
    expect(nextSlideId(ids, 'gone')).toBe('neon-tetris');
    expect(nextSlideId([], 'neon-tetris')).toBe('neon-tetris');
  });
});

describe('shouldAutoAdvance', () => {
  const running: CarouselState = {
    playing: true,
    hovered: false,
    focused: false,
    tabHidden: false,
    suspended: false,
    slideCount: 3,
  };

  it('runs when nothing holds it', () => {
    expect(shouldAutoAdvance(running)).toBe(true);
  });

  it.each<Partial<CarouselState>>([
    { playing: false },
    { hovered: true },
    { focused: true },
    { tabHidden: true },
    { suspended: true },
    { slideCount: 1 },
  ])('holds with %o', (change) => {
    expect(shouldAutoAdvance({ ...running, ...change })).toBe(false);
  });
});
