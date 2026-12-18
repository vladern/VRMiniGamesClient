export interface GameInfo {
  id: string;
  slug: string;
  title: string;
  /** One-line pitch shown on the hub card. */
  tagline?: string;
  description: string;
  category: string;
  players: string;
  controls: string;
  accentColor: string;
  coverImage?: string;
  coverAlt?: string;
  modeBadge?: string;
  highlights?: string[];
}

export interface ScoreEntry {
  id: string;
  gameId: string;
  playerName: string;
  score: number;
  level: number;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email?: string | null;
}

export interface MatchRoom {
  id: string;
  gameId: string;
  hostName: string;
  guestName: string | null;
  status: string;
  hostScore: number;
  guestScore: number;
  hostState?: string | null;
  guestState?: string | null;
  hostSignal?: string | null;
  guestSignal?: string | null;
  createdAt: string;
  updatedAt?: string;
}
