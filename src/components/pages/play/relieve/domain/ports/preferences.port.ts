import type { PictureSettings } from '../film/picture-settings.types';
import type { QualityChoice } from '../quality/quality.types';

export interface Preferences {
  picture: PictureSettings;
  quality: QualityChoice;
}

/** What the viewer chose the last time. */
export interface PreferencesStore {
  load(): Partial<Preferences>;
  save(preferences: Preferences): void;
}
