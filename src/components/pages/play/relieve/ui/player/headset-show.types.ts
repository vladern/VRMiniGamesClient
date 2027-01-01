import type { HatName, PersonName } from '../../domain/company/company.types';
import type { PictureSettings } from '../../domain/film/picture-settings.types';
import type { LoadingCard } from '../../domain/watched/loading-card.types';
import type { FilmView } from '../scene/film-view.types';
import type { CinemaState } from './cinema.types';

export interface HeadsetEvents {
  onPicture(picture: PictureSettings): void;
  /** Puts on the next subtitles, or none after the last. */
  onNextCaptions(): void;
  /** Takes the subtitles off, or puts them on again. */
  onToggleCaptions(): void;
  onPerson(person: PersonName): void;
  onHat(hat: HatName): void;
  /** Turns the microphone on or off. Rejects with words for the viewer. */
  onMic(): Promise<void>;
  onEnd(): void;
}

export interface HeadsetFrame {
  now: number;
  frame: XRFrame | undefined;
  film: FilmView | null;
  /** Goes up when the film or its subtitles change. */
  version: number;
  picture: PictureSettings;
  /** What the panel calls the subtitles, or empty if the film has none. */
  captions: string;
  hasCaptionsOn: boolean;
  message: string;
  /** For the screen, while the film can't start. */
  card: LoadingCard | null;
  state: CinemaState;
}
