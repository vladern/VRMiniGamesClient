export type LibraryKind = 'film' | 'series' | 'episode' | 'folder';

/** Something of the media server: a film, or a place with more inside. */
export interface LibraryItem {
  id: string;
  kind: LibraryKind;
  title: string;
  /** Year, or season and episode. */
  detail: string;
  /** Address of its picture, or empty. */
  picture: string;
  /** Seconds. */
  position: number;
  duration: number;
  isWatched: boolean;
  /** Folders only: what the server keeps in them, for example `movies`. */
  collection: string;
}

export interface LibraryPage {
  items: LibraryItem[];
  total: number;
}

export interface LibraryHome {
  resumable: LibraryItem[];
  next: LibraryItem[];
  folders: LibraryItem[];
}
