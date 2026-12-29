import type { NamedCaptions, RoomFilm } from '../../domain/together/together.types';

export interface FilmFile {
  /** Number of the film it belongs to. */
  film: number;
  data: Blob;
}

/** A film the host puts on. */
export interface HostFilm extends Omit<RoomFilm, 'number' | 'size' | 'type'> {
  /** Null for the demo. */
  data: Blob | null;
  captions: NamedCaptions[];
}

/** A film that arrived. */
export interface GuestFilm extends RoomFilm {
  data: Blob | null;
  captions: NamedCaptions[];
}
