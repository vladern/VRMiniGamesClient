import { addLikeness } from '../../../domain/film/add-likeness';
import { barsOfMoments } from '../../../domain/film/bars-of-moments';
import type { Bars, GreyPicture } from '../../../domain/film/bars.types';
import { detectLayout } from '../../../domain/film/detect-layout';
import type { FrameLayout } from '../../../domain/film/frame-layout.types';
import type { Likeness } from '../../../domain/film/likeness.types';
import { isDoubtful } from '../../../domain/film/is-doubtful';
import { seeBars } from '../../../domain/film/see-bars';
import { unplayableAudio } from '../../../domain/film/unplayable-audio';
import { LOOK_SIZE } from '../../scene/look-size';
import type { VideoFacts } from './inspect-video.types';
import { openVideo } from './open-video';

const MOMENTS = [0.12, 0.45, 0.72, 0.28, 0.6, 0.85];
/** For a film that isn't clear yet. It takes less than finding out with the AI already at work. */
const MORE_MOMENTS = [0.2, 0.52, 0.36, 0.66, 0.79, 0.06, 0.4, 0.9];
/** A file that is slow to move around in is looked at less. */
const ENOUGH_MS = 5000;
const { width: WIDTH, height: HEIGHT } = LOOK_SIZE;
/** The index of a file is at one of its ends. */
const INDEX_BYTES = { start: 1 << 20, end: 4 << 20 };
const SEEK_LIMIT_MS = 4000;

/** Looks at a few moments of the film, and at its index, to know what it is before it starts. */
export async function inspectVideo(file: File, url: string): Promise<VideoFacts> {
  const { video, close } = await openVideo(url, { muted: true });
  try {
    const context = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true })!;
    const pictures: GreyPicture[] = [];
    const look = async (moments: readonly number[]): Promise<void> => {
      const since = performance.now();
      for (const moment of moments) {
        if (performance.now() - since > ENOUGH_MS) break;
        if (!Number.isFinite(video.duration) || !(await goTo(video, video.duration * moment))) break;
        context.drawImage(video, 0, 0, WIDTH, HEIGHT);
        const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);
        const grey = Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11);
        pictures.push({ grey, width: WIDTH, height: HEIGHT });
      }
    };
    const barsIn = (kind: FrameLayout): Bars => barsOfMoments(pictures.map((picture) => seeBars(picture, kind)));
    const compare = (): Likeness => {
      const likeness: Likeness = { across: [], down: [] };
      const frameBars = barsIn('mono');
      for (const picture of pictures) addLikeness(likeness, picture, frameBars);
      return likeness;
    };
    const judge = (likeness: Likeness): FrameLayout => detectLayout({ name: file.name, width: video.videoWidth, height: video.videoHeight, likeness });
    await look(MOMENTS);
    let likeness = compare();
    if (judge(likeness) === 'mono' && isDoubtful(likeness)) {
      await look(MORE_MOMENTS);
      likeness = compare();
    }
    const layout = judge(likeness);
    const index = await new Blob([file.slice(0, INDEX_BYTES.start), file.slice(Math.max(INDEX_BYTES.start, file.size - INDEX_BYTES.end))]).arrayBuffer();
    return {
      layout,
      bars: barsIn(layout),
      silentAudio: unplayableAudio(new Uint8Array(index)),
    };
  } finally {
    close();
  }
}

/** False if the file takes too long to go there. */
function goTo(video: HTMLVideoElement, time: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), SEEK_LIMIT_MS);
    video.onseeked = () => {
      clearTimeout(timer);
      resolve(true);
    };
    video.currentTime = time;
  });
}
