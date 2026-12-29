import { QUALITY_LEVELS } from '../../domain/quality/quality-levels';
import { FilmReel } from './film/film-reel';
import type { FilmSource } from './film/film.types';
import { PhotoReel } from './film/photo-reel';
import type { ReelParts } from './film/reel.types';
import type { BenchRecorder } from './measure/bench-recorder';

/** The AI was trained with pictures of this size, but on a headset or a phone they take too long. */
const PHOTO_DEPTH_SIDE = { light: 392, full: 518 };
/** A headset gets the depth of the whole film ready before it starts, or of this much of a long one, and the AI rests while it plays. */
const AHEAD_SECONDS = { light: 600, full: 120 };
/** On a page the film can start sooner: a pause there doesn't bother as much as inside a headset. */
const START_SECONDS = { light: 20, full: 3 };

export async function openReel(source: FilmSource, level: number, isLightDevice: boolean, parts: ReelParts, recorder: BenchRecorder): Promise<FilmReel | PhotoReel> {
  const device = isLightDevice ? 'light' : 'full';
  if (source.kind === 'photo') return new PhotoReel(source, PHOTO_DEPTH_SIDE[device], parts);
  const film = await source.open();
  if (source.start > 0) film.video.currentTime = source.start;
  return new FilmReel(film, source, { level: QUALITY_LEVELS[level], aheadSeconds: AHEAD_SECONDS[device], startSeconds: START_SECONDS[device], isSpread: isLightDevice, isStill: isLightDevice }, parts, recorder);
}
