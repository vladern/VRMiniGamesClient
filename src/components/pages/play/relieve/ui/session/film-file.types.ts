export interface FilmFile {
  file: File;
  /** Lets the browser open the same file another day. */
  handle: FileSystemFileHandle | null;
}

/** Not every browser gives handles, and the types leave them out. */
export type DroppedItem = DataTransferItem & { getAsFileSystemHandle?: () => Promise<FileSystemHandle | null> };

/** Same with the picker that gives them. */
export interface FilePickers {
  showOpenFilePicker?: (options: { multiple: boolean }) => Promise<FileSystemFileHandle[]>;
}

export interface PermissionHandle {
  requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
}
