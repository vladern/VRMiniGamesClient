import type { KeptMap } from '../domain/ports/kept-depth.port';

/** A map in the database, found by its film and its time. */
export interface KeptDepthRow extends KeptMap {
  film: string;
  time: number;
}

/** What the maps of a film take, and when the last one was made. */
export interface KeptFilmRow {
  id: string;
  bytes: number;
  at: number;
}
