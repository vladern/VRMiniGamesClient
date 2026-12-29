import type { GuestFilm } from '../../application/together/party.types';
import { openVideo } from '../player/film/open-video';
import { DEMO_FILM } from './demo-film';
import type { OpenedFile } from './open-film-file.types';

/** The film that the host of a room shares, for the cinema. */
export function roomFilm({ number, title, layout, data }: GuestFilm): Omit<OpenedFile, 'silentAudio'> {
  const id = `room:${number}`;
  if (!data) return { source: { ...DEMO_FILM, id }, close: () => undefined };
  const url = URL.createObjectURL(data);
  return { source: { kind: 'video', id, title, layout, start: 0, open: (settings) => openVideo(url, settings) }, close: () => URL.revokeObjectURL(url) };
}
