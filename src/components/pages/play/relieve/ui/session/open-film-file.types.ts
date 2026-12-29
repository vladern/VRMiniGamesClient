import type { FilmSource } from '../player/film/film.types';

export interface OpenedFile {
  source: FilmSource;
  /** A soundtrack this browser can't play. */
  silentAudio: string | null;
  close: () => void;
}
