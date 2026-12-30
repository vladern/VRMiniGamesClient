import type { LibraryItem } from '../../domain/library/library.types';
import type { PlayableFilm } from '../../domain/ports/media-server.port';
import { resumePoint } from '../../domain/watched/resume-point';
import type { VideoSource } from '../player/film/film.types';
import { openStream } from '../player/film/open-stream';
import { openVideo } from '../player/film/open-video';

/** A film of the server, for the cinema. */
export function libraryFilm({ id, title, position, duration }: LibraryItem, { url, isConverted, layout, report }: PlayableFilm): VideoSource {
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
  };
}
