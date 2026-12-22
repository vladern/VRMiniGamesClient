import type { IconName } from '../../../../../shared/utils/icon-name.types';

export type DeviceTag = 'vr' | 'pc' | 'mobile';
export type DeviceFilter = 'all' | 'vr' | 'mobile';
export type PlayModeId = 'solo' | 'online' | 'local';

export interface PlayMode {
  id: PlayModeId;
  title: string;
  description: string;
  icon: IconName;
}

export interface HubGameMeta {
  id: string;
  /** Where the game itself runs. */
  path: string;
  /** The page that presents the game: public, indexed and linked from the hub. */
  pagePath: string;
  shortName: string;
  /** Name in katakana for the shop signs. Decoration only: the English title is always next to it. */
  signText: string;
  /** CSS value for the component-level `--accent` property. */
  accent: string;
  /** Horizontal point of the cover that stays in view when a narrow screen crops it. */
  coverFocus: string;
  devices: DeviceTag[];
  supportsRooms: boolean;
  /** False while the game does not save scores, so the rankings leave it out. */
  hasRanking: boolean;
  /** What the `level` of a score entry means in this game. */
  levelUnit: 'Level' | 'Rally' | 'Wave';
  heroBlurb: string;
  sheetBlurb: string;
  modes: PlayMode[];
  controls: { icon: IconName; text: string }[];
}
