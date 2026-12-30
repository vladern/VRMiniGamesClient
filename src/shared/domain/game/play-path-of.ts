import { PLAY_PATHS } from './play-paths';

/** Where a game is played, or the home page for one that this client doesn't know. */
export function playPathOf(gameId: string): string {
  return (PLAY_PATHS as Record<string, string>)[gameId] ?? '/';
}
