export interface GameInfo {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  players: string;
  controls: string;
  accentColor: string;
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
  email: string;
}

export interface MatchRoom {
  id: string;
  gameId: string;
  hostName: string;
  guestName: string | null;
  status: string;
  hostScore: number;
  guestScore: number;
  createdAt: string;
}
