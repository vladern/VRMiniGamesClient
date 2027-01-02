import type { LibraryItem } from '../../domain/library/library.types';
import type { PlayableFilm, SecondReading } from '../../domain/ports/media-server.port';
import { resumePoint } from '../../domain/watched/resume-point';
import type { OpenVideo, VideoSource } from '../player/film/film.types';
import { openStream } from '../player/film/open-stream';
import { openVideo } from '../player/film/open-video';

/** The server stops converting what nobody asks for in a minute, and reading ahead rests for longer. */
const KEEP_EVERY_MS = 30_000;

/** A film of the server, for the cinema. */
export function libraryFilm({ id, title, position, duration }: LibraryItem, { url, isConverted, layout, readApart, report }: PlayableFilm): VideoSource {
  return {
    kind: 'video',
    id: `jellyfin:${id}`,
    title,
    layout,
    // The server only knows what the name says.
    isUnseen: true,
    start: resumePoint(position, duration),
    report,
    open: (settings) => (isConverted ? openStream(url, settings) : openVideo(url, settings)),
    ...(readApart && { openApart: async (settings?: Partial<HTMLVideoElement>) => openReading(await readApart(), settings) }),
  };
}

async function openReading({ url, keep, close }: SecondReading, settings?: Partial<HTMLVideoElement>): Promise<OpenVideo> {
  try {
    const film = await openStream(url, settings);
    const timer = setInterval(keep, KEEP_EVERY_MS);
    const closeVideo = film.close;
    film.close = () => {
      clearInterval(timer);
      closeVideo();
      close();
    };
    return film;
  } catch (error) {
    close();
    throw error;
  }
}
