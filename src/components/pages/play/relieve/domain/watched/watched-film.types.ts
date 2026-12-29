/** A film left halfway. */
export interface WatchedFilm {
  id: string;
  title: string;
  origin: 'device' | 'jellyfin';
  /** Seconds. */
  position: number;
  duration: number;
  /** When it was last watched, in milliseconds. */
  at: number;
}
