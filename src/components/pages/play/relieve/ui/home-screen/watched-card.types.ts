import type { LibraryItem } from '../../domain/library/library.types';

export interface WatchedCard {
  id: string;
  title: string;
  /** Address of its picture, or empty. */
  picture: string;
  /** 0 to 1. */
  share: number;
  detail: string;
  /** The film of the server it stands for. Null for files of the device. */
  item: LibraryItem | null;
}
