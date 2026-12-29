import type { PictureSettings } from '../../domain/film/picture-settings.types';
import type { FilmView } from '../scene/film-view.types';
import type { CinemaState } from './cinema.types';

export interface HeadsetEvents {
  onPicture(picture: PictureSettings): void;
  onEnd(): void;
}

export interface HeadsetFrame {
  now: number;
  frame: XRFrame | undefined;
  film: FilmView | null;
  /** Goes up when the film or its subtitles change. */
  version: number;
  picture: PictureSettings;
  state: CinemaState;
}
