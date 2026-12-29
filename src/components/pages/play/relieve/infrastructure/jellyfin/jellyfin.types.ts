/** The parts of the answers of Jellyfin that are used here, with its own names. */
export interface JellyfinItem {
  Id: string;
  Name: string;
  Type: string;
  CollectionType?: string;
  ProductionYear?: number;
  SeriesName?: string;
  SeriesId?: string;
  SeriesPrimaryImageTag?: string;
  ParentIndexNumber?: number;
  IndexNumber?: number;
  RunTimeTicks?: number;
  ImageTags?: Record<string, string>;
  UserData?: { PlaybackPositionTicks?: number; Played?: boolean };
}

export interface JellyfinItems {
  Items: JellyfinItem[];
  TotalRecordCount: number;
}

export interface JellyfinStream {
  Index: number;
  Type: string;
  Width?: number;
  Height?: number;
  DisplayTitle?: string;
  Language?: string;
  IsTextSubtitleStream?: boolean;
}

export interface JellyfinSource {
  Id: string;
  Name?: string;
  ETag?: string;
  Video3DFormat?: string;
  SupportsDirectPlay?: boolean;
  TranscodingUrl?: string;
  DefaultSubtitleStreamIndex?: number;
  MediaStreams?: JellyfinStream[];
}

export interface JellyfinPlayback {
  PlaySessionId?: string;
  MediaSources?: JellyfinSource[];
  ErrorCode?: string;
}

export interface JellyfinLogin {
  AccessToken: string;
  User: { Id: string };
}

export interface JellyfinQuickConnect {
  Secret: string;
  Code: string;
  Authenticated: boolean;
}

/** What stays on this device between visits. The password never does. */
export interface JellyfinAccount {
  address: string;
  deviceId: string;
  token: string;
  userId: string;
}

/** What a server tells anybody who asks. */
export interface JellyfinInfo {
  Id?: string;
  ServerName?: string;
  Version?: string;
}
