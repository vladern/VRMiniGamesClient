import type { WatchedFilm } from '../watched/watched-film.types';

export interface WatchedEntry {
  film: WatchedFilm;
  /** The moment it was left at. */
  picture: Blob | null;
  /** Lets the browser open the same file again, where it can. */
  handle: FileSystemFileHandle | null;
}

/** Remembers, only on this device, the films left halfway. */
export interface WatchedFilms {
  /** The latest first. */
  list(): Promise<WatchedEntry[]>;
  save(entry: WatchedEntry): Promise<void>;
  remove(id: string): Promise<void>;
}
