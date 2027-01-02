const DATABASE = 'relieve-model-pieces-v1';
const PIECES = 'pieces';
/** Little enough for a headset to write without trouble. */
const PIECE_BYTES = 4_000_000;

const done = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(PIECES);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Keeps a big file in pieces, for a browser that can't keep it whole. */
export async function keepInPieces(name: string, file: Blob): Promise<void> {
  const database = await open();
  try {
    const count = Math.ceil(file.size / PIECE_BYTES);
    for (let i = 0; i < count; i++) {
      const piece = await file.slice(i * PIECE_BYTES, (i + 1) * PIECE_BYTES).arrayBuffer();
      const transaction = database.transaction(PIECES, 'readwrite');
      transaction.objectStore(PIECES).put(piece, `${name}#${i}`);
      // Written last, it tells that they are all there.
      if (i === count - 1) transaction.objectStore(PIECES).put(count, name);
      await done(transaction);
    }
  } finally {
    database.close();
  }
}

/** The file, or null if it isn't there whole. */
export async function readPieces(name: string): Promise<Blob | null> {
  const database = await open();
  try {
    const store = database.transaction(PIECES).objectStore(PIECES);
    const read = (key: string): Promise<unknown> =>
      new Promise((resolve, reject) => {
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const count = (await read(name)) as number | undefined;
    if (!count) return null;
    const pieces = await Promise.all(Array.from({ length: count }, (_, i) => read(`${name}#${i}`)));
    return pieces.every((piece) => piece instanceof ArrayBuffer) ? new Blob(pieces as ArrayBuffer[]) : null;
  } finally {
    database.close();
  }
}
