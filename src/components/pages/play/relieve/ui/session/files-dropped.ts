import type { DroppedItem, FilmFile } from './film-file.types';


/** The files dropped on the page, with their handle where the browser gives it. Everything has to be asked for at once. */
export function filesDropped({ items }: DataTransfer): Promise<FilmFile[]> {
  const found = Array.from(items as Iterable<DroppedItem>)
    .filter(({ kind }) => kind === 'file')
    .map(async (item): Promise<FilmFile | null> => {
      const file = item.getAsFile();
      const handle = await item.getAsFileSystemHandle?.().catch(() => null);
      return file && { file, handle: handle?.kind === 'file' ? (handle as FileSystemFileHandle) : null };
    });
  return Promise.all(found).then((files) => files.filter((file) => file !== null));
}
