import type { KeptDepth, KeptMap } from '../domain/ports/kept-depth.port';
import type { KeptDepthRow, KeptFilmRow } from './kept-depth.types';

/** Goes up with the model: the maps of another one are of no use. */
const DATABASE = 'relieve-depth-v1';
const MAPS = 'maps';
const FILMS = 'films';
const MOST_BYTES = 1e9;
/** The browser may offer less, and the rest of the site needs some too. */
const MOST_SHARE = 0.2;
/** Maps dropped from the start of a film that takes all the room by itself. */
const DROPPED_AT_ONCE = 100;

const answer = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const stretch = (film: string, from: number, to: number, isAfter = false): IDBKeyRange => IDBKeyRange.bound([film, from], [film, to], isAfter);

/** In a database of its own, apart from the films left halfway. What doesn't fit pushes out the film that was watched the longest ago. */
export class KeptDepthStorage implements KeptDepth {
  private database: Promise<IDBDatabase> | null = null;
  private room: Promise<number> | null = null;

  constructor(private readonly mostBytes = MOST_BYTES) {}

  async read(film: string, from: number, to: number): Promise<KeptMap[]> {
    try {
      const maps = (await this.begin('readonly')).objectStore(MAPS);
      return await answer<KeptDepthRow[]>(maps.getAll(stretch(film, from, to)));
    } catch {
      // Private windows may refuse to store anything.
      return [];
    }
  }

  async save(film: string, map: KeptMap, after: number | null): Promise<void> {
    try {
      const room = await (this.room ??= this.measure());
      const transaction = await this.begin('readwrite');
      const maps = transaction.objectStore(MAPS);
      const films = transaction.objectStore(FILMS);
      const { time } = map.note;
      const freed = await this.drop(maps, stretch(film, after ?? time, time, after !== null));
      maps.put({ ...map, film, time } satisfies KeptDepthRow);
      const all = await answer<KeptFilmRow[]>(films.getAll());
      const before = all.find(({ id }) => id === film)?.bytes ?? 0;
      const row = { id: film, bytes: before - freed + map.squeezed.length, at: Date.now() };
      films.put(row);
      await this.makeRoom(transaction, [...all.filter(({ id }) => id !== film), row], room);
    } catch {
      // Without it, the film only has to be made 3D again the next time.
    }
  }

  async forget(film: string): Promise<void> {
    try {
      const transaction = await this.begin('readwrite');
      transaction.objectStore(MAPS).delete(stretch(film, 0, Infinity));
      transaction.objectStore(FILMS).delete(film);
    } catch {
      // There was nothing to forget.
    }
  }

  /** The film in use is the last of `films`, so it is the last one to lose anything. */
  private async makeRoom(transaction: IDBTransaction, films: KeptFilmRow[], room: number): Promise<void> {
    const inUse = films[films.length - 1];
    const others = films.slice(0, -1).sort((a, b) => a.at - b.at);
    let total = films.reduce((sum, { bytes }) => sum + bytes, 0);
    while (total > room && others.length > 0) {
      const { id, bytes } = others.shift()!;
      transaction.objectStore(MAPS).delete(stretch(id, 0, Infinity));
      transaction.objectStore(FILMS).delete(id);
      total -= bytes;
    }
    if (total <= room) return;
    const freed = await this.drop(transaction.objectStore(MAPS), stretch(inUse.id, 0, Infinity), DROPPED_AT_ONCE);
    transaction.objectStore(FILMS).put({ ...inUse, bytes: inUse.bytes - freed });
  }

  /** Deletes the first maps of a stretch, and tells how many bytes that leaves free. */
  private drop(maps: IDBObjectStore, range: IDBKeyRange, most = Infinity): Promise<number> {
    return new Promise((resolve, reject) => {
      const request = maps.openCursor(range);
      let freed = 0;
      let count = 0;
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || count++ === most) {
          resolve(freed);
          return;
        }
        freed += (cursor.value as KeptDepthRow).squeezed.length;
        cursor.delete();
        cursor.continue();
      };
    });
  }

  private async measure(): Promise<number> {
    const { quota = Infinity } = await navigator.storage.estimate().catch(() => ({ quota: Infinity }));
    return Math.min(this.mostBytes, quota * MOST_SHARE);
  }

  private async begin(mode: IDBTransactionMode): Promise<IDBTransaction> {
    return (await (this.database ??= this.open())).transaction([MAPS, FILMS], mode);
  }

  private async open(): Promise<IDBDatabase> {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(MAPS, { keyPath: ['film', 'time'] });
      request.result.createObjectStore(FILMS, { keyPath: 'id' });
    };
    return answer(request);
  }
}
