import { deviceFilmId } from '../../domain/watched/device-film-id';
import { filmTitle } from '../../domain/watched/film-title';
import type { FilmSource } from '../player/film/film.types';
import { inspectVideo } from '../player/film/inspect-video';
import { openVideo } from '../player/film/open-video';
import type { OpenedFile } from './open-film-file.types';

const PHOTO = /\.(jpe?g|png|webp|avif|gif|bmp|heic)$/i;

/** Turns a file of the device into something the cinema can show. The file is read where it is, and only goes to those the viewer invites. */
export async function openFilmFile(file: File, start: number): Promise<OpenedFile> {
  const id = deviceFilmId(file);
  const title = filmTitle(file.name);
  if (file.type.startsWith('image/') || PHOTO.test(file.name)) {
    const picture = await createImageBitmap(file).catch(() => {
      throw new Error("This browser can't open the photo. Try a JPG or a PNG.");
    });
    return { source: { kind: 'photo', id, title, layout: 'mono', picture }, silentAudio: null, close: () => picture.close() };
  }
  const url = URL.createObjectURL(file);
  try {
    const { layout, bars, silentAudio } = await inspectVideo(file, url);
    const source: FilmSource = { kind: 'video', id, title, layout, bars, isUnseen: true, start, shared: file, open: (settings) => openVideo(url, settings) };
    return { source, silentAudio, close: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
