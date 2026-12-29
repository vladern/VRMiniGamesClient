import type { StoredFrame } from './frame-store.types';

export interface StoredDepth extends StoredFrame {
  /** It is the first map after a change of shot. */
  startsShot: boolean;
  /** Where the copy of its frame is, among the picture marks. */
  mark: number;
}
