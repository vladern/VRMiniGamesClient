import type { WatchedEntry, WatchedFilms } from '../domain/ports/watched-films.port';

const DATABASE = 'relieve';
const STORE = 'watched';
const MOST = 12;

export class WatchedFilmsStorage implements WatchedFilms {
  private database: Promise<IDBDatabase> | null = null;

  async list(): Promise<WatchedEntry[]> {
    try {
      const entries = await this.run<WatchedEntry[]>('readonly', (store) => store.getAll());
      return entries.sort((a, b) => b.film.at - a.film.at);
    } catch {
      // Private windows may refuse to store anything.
      return [];
    }
  }

  async save(entry: WatchedEntry): Promise<void> {
    try {
      await this.run('readwrite', (store) => store.put(entry, entry.film.id));
      for (const { film } of (await this.list()).slice(MOST)) await this.remove(film.id);
    } catch {
      // Not remembering a film is no reason to stop it.
    }
  }

  async remove(id: string): Promise<void> {
    await this.run('readwrite', (store) => store.delete(id)).catch(() => undefined);
  }

  private async run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const database = await (this.database ??= this.open());
    const request = action(database.transaction(STORE, mode).objectStore(STORE));
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    });
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}
