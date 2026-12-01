import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { AuthUser, GameInfo, MatchRoom, ScoreEntry } from '../domain/models';

const LOCAL_SCORES_KEY = 'vrmg_local_scores_v2';
const LOCAL_USER_KEY = 'vrmg_user_v2';

const DEFAULT_GAMES: GameInfo[] = [
  {
    id: 'neon-tetris',
    slug: 'neon-tetris',
    title: 'Neon Tetris',
    description:
      'Classic 10x20 tetromino stacker with 7-bag randomization, ghost piece preview, wall kicks, hard drop, and live global leaderboard.',
    category: 'Puzzle & Spatial',
    players: '1P · Leaderboard',
    controls: 'Arrow keys / WASD to move & rotate, Space to hard drop',
    accentColor: '#00f5d4',
  },
  {
    id: 'cyber-pong',
    slug: 'cyber-pong',
    title: 'Cyber Pong',
    description:
      'High-speed neon paddle duel supporting 1P vs Adaptive AI and 2P Local Multiplayer with angle physics and rally combos.',
    category: 'Arcade Multiplayer',
    players: '1P vs AI · 2P Local',
    controls: 'P1: W/S · P2: Up/Down arrows · Space to pause',
    accentColor: '#ff2e97',
  },
];

const DEFAULT_SCORES: ScoreEntry[] = [
  { id: 'seed-1', gameId: 'neon-tetris', playerName: 'VladPlayer', score: 4200, level: 5, createdAt: new Date().toISOString() },
  { id: 'seed-2', gameId: 'neon-tetris', playerName: 'NeoArchitect', score: 2850, level: 4, createdAt: new Date().toISOString() },
  { id: 'seed-3', gameId: 'cyber-pong', playerName: 'VladPlayer', score: 7, level: 3, createdAt: new Date().toISOString() },
];

@Injectable({ providedIn: 'root' })
export class GraphqlGateway {
  readonly games = signal<GameInfo[]>(DEFAULT_GAMES);
  readonly rooms = signal<MatchRoom[]>([]);
  readonly serverStatus = signal<'online' | 'offline'>('offline');
  readonly currentUser = signal<AuthUser | null>(this.loadStoredUser());
  readonly playerName = signal<string>(this.loadStoredUser()?.username ?? 'GuestPlayer');

  private get endpoint(): string {
    if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
      return environment.localGraphqlUrl;
    }
    return environment.graphqlUrl;
  }

  private loadStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(LOCAL_USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private loadLocalScores(): ScoreEntry[] {
    try {
      const raw = localStorage.getItem(LOCAL_SCORES_KEY);
      return raw ? (JSON.parse(raw) as ScoreEntry[]) : [...DEFAULT_SCORES];
    } catch {
      return [...DEFAULT_SCORES];
    }
  }

  private saveLocalScores(scores: ScoreEntry[]): void {
    try {
      localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(scores));
    } catch {
      // ignore storage quota errors
    }
  }

  private async request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
      if (json.errors?.length) {
        throw new Error(json.errors[0].message);
      }
      if (!json.data) {
        throw new Error('Empty GraphQL response');
      }
      this.serverStatus.set('online');
      return json.data;
    } finally {
      clearTimeout(timer);
    }
  }

  async syncOverview(): Promise<void> {
    try {
      const data = await this.request<{ games: GameInfo[]; rooms: MatchRoom[] }>(`
        query {
          games { id slug title description category players controls accentColor }
          rooms { id gameId hostName guestName status hostScore guestScore createdAt }
        }
      `);
      if (data.games?.length) {
        this.games.set(data.games);
      }
      if (data.rooms) {
        this.rooms.set(data.rooms);
      }
    } catch {
      this.serverStatus.set('offline');
    }
  }

  async getLeaderboard(gameId: string, limit = 8): Promise<ScoreEntry[]> {
    try {
      const data = await this.request<{ leaderboard: ScoreEntry[] }>(
        `query($gameId: ID!, $limit: Int) {
          leaderboard(gameId: $gameId, limit: $limit) {
            id gameId playerName score level createdAt
          }
        }`,
        { gameId, limit }
      );
      return data.leaderboard;
    } catch {
      this.serverStatus.set('offline');
      return this.loadLocalScores()
        .filter((s) => s.gameId === gameId)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    }
  }

  async submitScore(gameId: string, score: number, level = 1): Promise<ScoreEntry> {
    const player = this.playerName().trim() || 'GuestPlayer';
    try {
      const data = await this.request<{ submitScore: ScoreEntry }>(
        `mutation($input: SubmitScoreInput!) {
          submitScore(input: $input) { id gameId playerName score level createdAt }
        }`,
        { input: { gameId, playerName: player, score, level } }
      );
      return data.submitScore;
    } catch {
      this.serverStatus.set('offline');
      const localEntry: ScoreEntry = {
        id: `local-${Date.now()}`,
        gameId,
        playerName: player,
        score,
        level,
        createdAt: new Date().toISOString(),
      };
      const all = [localEntry, ...this.loadLocalScores()];
      this.saveLocalScores(all);
      return localEntry;
    }
  }

  async createRoom(gameId: string): Promise<MatchRoom | null> {
    const hostName = this.playerName().trim() || 'GuestPlayer';
    try {
      const data = await this.request<{ createRoom: MatchRoom }>(
        `mutation($gameId: ID!, $hostName: String!) {
          createRoom(gameId: $gameId, hostName: $hostName) {
            id gameId hostName guestName status hostScore guestScore createdAt
          }
        }`,
        { gameId, hostName }
      );
      this.rooms.update((list) => [data.createRoom, ...list]);
      return data.createRoom;
    } catch {
      this.serverStatus.set('offline');
      return null;
    }
  }

  async joinRoom(roomId: string): Promise<MatchRoom | null> {
    const guestName = this.playerName().trim() || 'GuestPlayer';
    try {
      const data = await this.request<{ joinRoom: MatchRoom }>(
        `mutation($roomId: ID!, $guestName: String!) {
          joinRoom(roomId: $roomId, guestName: $guestName) {
            id gameId hostName guestName status hostScore guestScore createdAt
          }
        }`,
        { roomId, guestName }
      );
      this.rooms.update((list) => list.map((r) => (r.id === roomId ? data.joinRoom : r)));
      return data.joinRoom;
    } catch {
      this.serverStatus.set('offline');
      return null;
    }
  }

  async login(email: string, password: string): Promise<string | null> {
    try {
      const data = await this.request<{ login: { token: string; user: AuthUser } }>(
        `mutation($input: LoginInput!) {
          login(input: $input) { token user { id username email } }
        }`,
        { input: { email, password } }
      );
      this.currentUser.set(data.login.user);
      this.playerName.set(data.login.user.username);
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(data.login.user));
      return null;
    } catch (err) {
      return (err as Error).message || 'Login failed';
    }
  }

  logout(): void {
    this.currentUser.set(null);
    this.playerName.set('GuestPlayer');
    localStorage.removeItem(LOCAL_USER_KEY);
  }
}
