import type { Caption } from '../../domain/captions/caption.types';

export type Screen = 'home' | 'player' | 'jellyfin';

export interface CaptionTrack {
  name: string;
  captions: readonly Caption[];
}
