import type { PictureSize } from './true-size.types';

/** Square pixels are the rule from this width on. Older formats, such as a DVD, do squeeze their picture. */
const HIGH_DEFINITION = 1280;
/** Wider than a screen, as most films are, but not so wide that it may be two views side by side. */
const FILM = { from: 1.8, to: 2.6 };
/** Less than this is only rounding. */
const SQUEEZE = 0.97;

/**
 * The size that gives the proportions of a film. Some files carry a wrong label that asks to show a wide film as 16:9,
 * and everybody in it looks taller than they are. `pixels` is what the file really holds and `labelled` what it asks for.
 */
export function trueSize(pixels: PictureSize, labelled: PictureSize): PictureSize {
  const aspect = pixels.width / pixels.height;
  const isFilm = pixels.width >= HIGH_DEFINITION && aspect > FILM.from && aspect < FILM.to;
  return isFilm && labelled.width / labelled.height < aspect * SQUEEZE ? pixels : labelled;
}
