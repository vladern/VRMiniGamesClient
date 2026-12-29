import type { HatName, PersonName } from '../company/company.types';
import type { PictureSettings } from '../film/picture-settings.types';
import type { QualityChoice } from '../quality/quality.types';

export interface Preferences {
  picture: PictureSettings;
  quality: QualityChoice;
  /** The best score in the game for the wait. */
  bestScore: number;
  /** Null until they choose. */
  person: PersonName | null;
  hat: HatName;
}

/** What the viewer chose the last time. */
export interface PreferencesStore {
  load(): Partial<Preferences>;
  save(preferences: Preferences): void;
}
