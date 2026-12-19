import type { LocalScoreStorage } from '../../domain/ports/score-repository.port';
import { browserStorage } from './browser-storage';
import type { ScoreEntry } from '../../domain/score/score.types';

const SCORES_KEY = 'vrmg_local_scores_v2';

const DEFAULT_SCORES: ScoreEntry[] = [
  { id: 'seed-1', gameId: 'neon-tetris', playerName: 'VladPlayer', score: 4200, level: 5, createdAt: new Date().toISOString() },
  { id: 'seed-2', gameId: 'neon-tetris', playerName: 'NeoArchitect', score: 2850, level: 4, createdAt: new Date().toISOString() },
  { id: 'seed-3', gameId: 'cyber-pong', playerName: 'VladPlayer', score: 7, level: 3, createdAt: new Date().toISOString() },
  { id: 'seed-4', gameId: 'cyber-pong', playerName: 'ArcadeBot', score: 5, level: 2, createdAt: new Date().toISOString() },
  { id: 'seed-5', gameId: 'a-blast', playerName: 'VladPlayer', score: 3400, level: 4, createdAt: new Date().toISOString() },
];

export class LocalScoresStorage implements LocalScoreStorage {
  all(): ScoreEntry[] {
    try {
      const raw = browserStorage.get(SCORES_KEY);
      return raw ? (JSON.parse(raw) as ScoreEntry[]) : [...DEFAULT_SCORES];
    } catch {
      return [...DEFAULT_SCORES];
    }
  }

  add(entry: ScoreEntry): void {
    browserStorage.set(SCORES_KEY, JSON.stringify([entry, ...this.all()]));
  }
}
