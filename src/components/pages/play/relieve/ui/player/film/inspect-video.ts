import { detectLayout } from '../../../domain/film/detect-layout';
import { halvesLikeness } from '../../../domain/film/halves-likeness';
import { unplayableAudio } from '../../../domain/film/unplayable-audio';
import type { VideoFacts } from './inspect-video.types';
import { openVideo } from './open-video';

const MOMENTS = [0.2, 0.45, 0.7];
const [WIDTH, HEIGHT] = [48, 36];
/** The index of a file is at one of its ends. */
const INDEX_BYTES = { start: 1 << 20, end: 4 << 20 };
const SEEK_LIMIT_MS = 4000;

/** Looks at a few moments of the film, and at its index, to know what it is before it starts. */
export async function inspectVideo(file: File, url: string): Promise<VideoFacts> {
  const { video, close } = await openVideo(url, { muted: true });
  try {
    const context = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true })!;
    const across: number[] = [];
    const down: number[] = [];
    for (const moment of MOMENTS) {
      if (!Number.isFinite(video.duration) || !(await goTo(video, video.duration * moment))) break;
      context.drawImage(video, 0, 0, WIDTH, HEIGHT);
      const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);
      const grey = Array.from({ length: WIDTH * HEIGHT }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11);
      for (const [list, direction] of [[across, 'across'], [down, 'down']] as const) {
        const likeness = halvesLikeness(grey, WIDTH, HEIGHT, direction);
        if (likeness !== null) list.push(likeness);
      }
    }
    const index = await new Blob([file.slice(0, INDEX_BYTES.start), file.slice(Math.max(INDEX_BYTES.start, file.size - INDEX_BYTES.end))]).arrayBuffer();
    return {
      layout: detectLayout({ name: file.name, width: video.videoWidth, height: video.videoHeight, acrossLikeness: across, downLikeness: down }),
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
