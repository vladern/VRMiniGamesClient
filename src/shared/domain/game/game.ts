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
