import type { DepthNote } from '../together/together.types';

/** A map as it is kept, together with the small copy of its frame. */
export interface KeptMap {
  note: DepthNote;
  /** Goes up each time the AI starts afresh: maps of different runs aren't in the same scale. */
  run: number;
  squeezed: Uint8Array<ArrayBuffer>;
}

/** Keeps, only on this device, the depth already made of each film. */
export interface KeptDepth {
  /** The maps of a stretch of the film, in order. */
  read(film: string, from: number, to: number): Promise<KeptMap[]>;
  /** Takes the place of those there were after `after`, the time of the map made before this one, or null if it is the first. */
  save(film: string, map: KeptMap, after: number | null): Promise<void>;
  forget(film: string): Promise<void>;
}
