import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { AuthUser, GameInfo, MatchRoom, ScoreEntry } from '../domain/models';

const LOCAL_SCORES_KEY = 'vrmg_local_scores_v2';
const LOCAL_USER_KEY = 'vrmg_user_v2';
const LOCAL_USERS_DB_KEY = 'vrmg_local_users_v1';

/** Signed-in user as persisted; `token` is absent for offline-only accounts. */
type StoredUser = AuthUser & { token?: string };

interface LocalUserRecord {
  id: string;
  username: string;
  password: string;
}

const DEFAULT_GAMES: GameInfo[] = [
  {
    id: 'neon-tetris',
    slug: 'neon-tetris',
    title: 'Cyber Blocks',
    tagline: 'Stack blocks inside a glowing well. Send garbage lines to your rival.',
    description: '3D VR and 2D classic block stacker with live 1v1 multiplayer.',
    category: 'Puzzle & Spatial VR',
    players: 'Solo · 1v1 online',
    controls: 'Arrows / WASD · Space hard drop · VR & mobile D-Pad',
    accentColor: '#00f5d4',
    coverImage: '/games/cyber-blocks.jpg',
    coverAlt: 'Cyber Blocks: glowing blocks falling inside a neon well on a grid floor',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['3D VR & 2D', '1v1 Online VS', 'Synthwave SFX'],
  },
  {
    id: 'cyber-pong',
    slug: 'cyber-pong',
    title: 'Cyber Volley',
    tagline: 'Curve shots and power smashes down a 10-metre neon court.',
    description: 'Fast 3D VR and 2D neon paddle duel against AI or online rivals.',
    category: 'Arcade Multiplayer VR',
    players: 'vs AI · 2 players',
    controls: 'Mouse / VR Laser / WASD · Arrows (P2) · Mobile D-Pad',
    accentColor: '#ff2e97',
    coverImage: '/games/cyber-volley.jpg',
    coverAlt: 'Cyber Volley: a neon court seen from behind your racket',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['10m 3D Court', 'Curve & Smash', 'AI & 2P Online'],
  },
  {
    id: 'a-blast',
    slug: 'a-blast',
    title: 'A-Blast',
    tagline: 'Dual-wield blasters and fight through three sectors of drones.',
    description: '3D WebXR wave shooter—dual-wield blasters and dodge incoming drone fire.',
    category: 'WebXR Shooter',
    players: 'Solo',
    controls: 'Mouse Aim + Click · WASD dodge · Dual VR Triggers',
    accentColor: '#ff9f1c',
    coverImage: '/games/a-blast-vr.jpg',
    coverAlt: 'A-Blast: two blasters firing at hovering drones',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['5 Drone Waves', 'Bullet Intercept', 'Dual VR Blasters'],
  },
];

function mergeGameMetadata(remoteGames: GameInfo[]): GameInfo[] {
  const localBySlug = new Map(DEFAULT_GAMES.map((game) => [game.slug, game]));
  const localById = new Map(DEFAULT_GAMES.map((game) => [game.id, game]));
  const seenIds = new Set<string>();

  const merged = remoteGames.map((remote) => {
    seenIds.add(remote.id);
    seenIds.add(remote.slug);
    const local = localBySlug.get(remote.slug) ?? localById.get(remote.id);
    if (!local) {
      return remote;
    }
    return {
      ...remote,
      // A backend that has not been redeployed yet may still send a game's old name.
      title: local.title,
      tagline: remote.tagline ?? local.tagline,
      description: local.description,
      players: local.players,
      coverImage: remote.coverImage ?? local.coverImage,
      coverAlt: remote.coverAlt ?? local.coverAlt,
      modeBadge: remote.modeBadge ?? local.modeBadge,
      highlights: remote.highlights?.length ? remote.highlights : local.highlights,
    };
  });

  for (const local of DEFAULT_GAMES) {
    if (!seenIds.has(local.id) && !seenIds.has(local.slug)) {
      merged.push(local);
    }
  }

  return merged;
}

const DEFAULT_SCORES: ScoreEntry[] = [
  { id: 'seed-1', gameId: 'neon-tetris', playerName: 'VladPlayer', score: 4200, level: 5, createdAt: new Date().toISOString() },
  { id: 'seed-2', gameId: 'neon-tetris', playerName: 'NeoArchitect', score: 2850, level: 4, createdAt: new Date().toISOString() },
  { id: 'seed-3', gameId: 'cyber-pong', playerName: 'VladPlayer', score: 7, level: 3, createdAt: new Date().toISOString() },
  { id: 'seed-4', gameId: 'cyber-pong', playerName: 'ArcadeBot', score: 5, level: 2, createdAt: new Date().toISOString() },
  { id: 'seed-5', gameId: 'a-blast', playerName: 'VladPlayer', score: 3400, level: 4, createdAt: new Date().toISOString() },
];

function safeGetStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, val: string): void {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // ignore storage quota errors
  }
}

function safeRemoveStorage(key: string): void {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export function normalizeRoomCode(input: string): string {
  const clean = input.trim().toUpperCase();
  if (!clean) return '';
  return clean.includes('-') ? clean : `ROOM-${clean}`;
}

@Injectable({ providedIn: 'root' })
export class GraphqlGateway {
  readonly games = signal<GameInfo[]>(DEFAULT_GAMES);
  readonly rooms = signal<MatchRoom[]>([]);
  readonly lastRoomError = signal<string | null>(null);
  readonly serverStatus = signal<'connecting' | 'online' | 'offline'>('connecting');
  readonly currentUser = signal<AuthUser | null>(this.loadStoredUser());
  readonly playerName = signal<string>(this.loadStoredUser()?.username ?? 'GuestPlayer');

  private sessionToken: string | null = this.loadStoredToken();

  private get endpoints(): string[] {
    if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
      return [environment.localGraphqlUrl, environment.graphqlUrl];
    }
    return [environment.graphqlUrl];
  }

  private loadStoredSession(): StoredUser | null {
    try {
      const raw = safeGetStorage(LOCAL_USER_KEY);
      return raw ? (JSON.parse(raw) as StoredUser) : null;
    } catch {
      return null;
    }
  }

  private loadStoredUser(): AuthUser | null {
    const session = this.loadStoredSession();
    if (!session) return null;
    const { token: _token, ...user } = session;
    return user;
  }

  private loadStoredToken(): string | null {
    return this.loadStoredSession()?.token ?? null;
  }

  /** Offline accounts have no server session, so they pass no token and any previous one is dropped. */
  private startSession(user: AuthUser, token?: string): void {
    this.currentUser.set(user);
    this.playerName.set(user.username);
    this.sessionToken = token ?? null;
    const stored: StoredUser = token ? { ...user, token } : user;
    safeSetStorage(LOCAL_USER_KEY, JSON.stringify(stored));
  }

  private loadLocalScores(): ScoreEntry[] {
    try {
      const raw = safeGetStorage(LOCAL_SCORES_KEY);
      return raw ? (JSON.parse(raw) as ScoreEntry[]) : [...DEFAULT_SCORES];
    } catch {
      return [...DEFAULT_SCORES];
    }
  }

  private saveLocalScores(scores: ScoreEntry[]): void {
    safeSetStorage(LOCAL_SCORES_KEY, JSON.stringify(scores));
  }

  private async postOnce<T>(
    url: string,
    query: string,
    variables?: Record<string, unknown>,
    token?: string | null
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
      if (json.errors?.length) {
        const appErr = new Error(json.errors[0].message);
        appErr.name = 'GraphqlAppError';
        throw appErr;
      }
      if (!json.data) {
        throw new Error('Empty GraphQL response');
      }
      return json.data;
    } finally {
      clearTimeout(timer);
    }
  }

  private async request<T>(
    query: string,
    variables?: Record<string, unknown>,
    token?: string | null
  ): Promise<T> {
    let lastError: unknown;
    for (const url of this.endpoints) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const data = await this.postOnce<T>(url, query, variables, token);
          this.serverStatus.set('online');
          return data;
        } catch (err) {
          lastError = err;
          if (err instanceof Error && err.name === 'GraphqlAppError') {
            throw err;
          }
          // Do not retry GraphQL application errors (like Invalid credentials)
          if (err instanceof Error && !err.message.startsWith('HTTP') && err.name !== 'AbortError' && !err.message.toLowerCase().includes('fetch')) {
            break;
          }
        }
      }
    }
    throw lastError ?? new Error('Network error');
  }

  async syncOverview(): Promise<void> {
    try {
      const data = await this.request<{ games: GameInfo[]; rooms: MatchRoom[] }>(`
        query {
          games { id slug title description category players controls accentColor }
          rooms { id gameId hostName guestName status hostScore guestScore createdAt updatedAt }
        }
      `);
      if (data.games?.length) {
        this.games.set(mergeGameMetadata(data.games));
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
      return data.leaderboard.filter((s) => s.score > 0);
    } catch {
      this.serverStatus.set('offline');
      return this.loadLocalScores()
        .filter((s) => s.gameId === gameId && s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    }
  }

  async submitScore(gameId: string, score: number, level = 1): Promise<ScoreEntry | null> {
    if (!Number.isFinite(score) || score <= 0) {
      return null;
    }
    const player = this.playerName().trim() || 'GuestPlayer';
    try {
      const data = await this.request<{ submitScore: ScoreEntry }>(
        `mutation($input: SubmitScoreInput!) {
          submitScore(input: $input) { id gameId playerName score level createdAt }
        }`,
        { input: { gameId, playerName: player, score, level } },
        this.sessionToken
      );
      return data.submitScore;
    } catch (err) {
      // The server answered and refused the score: it is not offline, so don't pretend it was saved.
      if (err instanceof Error && err.name === 'GraphqlAppError') {
        return null;
      }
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

  async createRoom(gameId: string): Promise<MatchRoom> {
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
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
      const localRoom: MatchRoom = {
        id: `LOCAL-${suffix}`,
        gameId,
        hostName,
        guestName: null,
        status: 'WAITING',
        hostScore: 0,
        guestScore: 0,
        createdAt: new Date().toISOString(),
      };
      this.rooms.update((list) => [localRoom, ...list]);
      return localRoom;
    }
  }

  async joinRoom(roomId: string, fallbackGameId = 'neon-tetris'): Promise<MatchRoom | null> {
    this.lastRoomError.set(null);
    const normalizedId = normalizeRoomCode(roomId);
    if (!normalizedId) {
      this.lastRoomError.set('Enter a room code.');
      return null;
    }
    const existing = this.rooms().find((r) => r.id.toUpperCase() === normalizedId);
    const rawName = this.playerName().trim() || 'GuestPlayer';
    const guestName = existing && existing.hostName === rawName ? `${rawName} (P2)` : rawName;

    if (normalizedId.startsWith('LOCAL-')) {
      let updated: MatchRoom | null = null;
      this.rooms.update((list) =>
        list.map((r) => {
          if (r.id.toUpperCase() !== normalizedId) return r;
          updated = { ...r, guestName, status: 'PLAYING' };
          return updated;
        })
      );
      if (!updated) {
        updated = {
          id: normalizedId,
          gameId: fallbackGameId,
          hostName: 'Host',
          guestName,
          status: 'PLAYING',
          hostScore: 0,
          guestScore: 0,
          createdAt: new Date().toISOString(),
        };
        this.rooms.update((list) => [updated!, ...list]);
      }
      return updated;
    }

    try {
      const data = await this.request<{ joinRoom: MatchRoom }>(
        `mutation($roomId: ID!, $guestName: String!) {
          joinRoom(roomId: $roomId, guestName: $guestName) {
            id gameId hostName guestName status hostScore guestScore hostState guestState hostSignal guestSignal createdAt updatedAt
          }
        }`,
        { roomId: normalizedId, guestName }
      );
      this.rooms.update((list) => {
        const exists = list.some((r) => r.id.toUpperCase() === normalizedId);
        return exists
          ? list.map((r) => (r.id.toUpperCase() === normalizedId ? data.joinRoom : r))
          : [data.joinRoom, ...list];
      });
      return data.joinRoom;
    } catch (err) {
      if (err instanceof Error && err.name === 'GraphqlAppError') {
        this.lastRoomError.set(err.message);
        return null;
      }
      this.serverStatus.set('offline');
      let updated: MatchRoom | null = null;
      this.rooms.update((list) =>
        list.map((r) => {
          if (r.id.toUpperCase() !== normalizedId) return r;
          updated = { ...r, guestName, status: 'PLAYING' };
          return updated;
        })
      );
      return updated;
    }
  }

  async getRoom(roomId: string): Promise<MatchRoom | null> {
    const normalizedId = roomId.trim().toUpperCase();
    const fetched = normalizedId.startsWith('LOCAL-') ? undefined : await this.fetchRoom(normalizedId);
    return fetched === undefined
      ? (this.rooms().find((r) => r.id.toUpperCase() === normalizedId) ?? null)
      : fetched;
  }

  /** `null` means the server answered that the room does not exist; `undefined` means it could not be asked. */
  async fetchRoom(roomId: string): Promise<MatchRoom | null | undefined> {
    const normalizedId = roomId.trim().toUpperCase();
    try {
      const data = await this.request<{ room: MatchRoom | null }>(
        `query($roomId: ID!) {
          room(roomId: $roomId) {
            id gameId hostName guestName status hostScore guestScore hostState guestState hostSignal guestSignal createdAt updatedAt
          }
        }`,
        { roomId: normalizedId }
      );
      if (data.room) {
        this.rooms.update((list) => {
          const exists = list.some((r) => r.id.toUpperCase() === normalizedId);
          return exists
            ? list.map((r) => (r.id.toUpperCase() === normalizedId ? data.room! : r))
            : [data.room!, ...list];
        });
      }
      return data.room;
    } catch {
      return undefined;
    }
  }

  async syncRoomState(
    roomId: string,
    role: 'host' | 'guest',
    stateJson: string,
    score?: number,
    status?: 'WAITING' | 'PLAYING' | 'FINISHED'
  ): Promise<MatchRoom | null> {
    const normalizedId = roomId.trim().toUpperCase();
    if (normalizedId.startsWith('LOCAL-')) return null;
    try {
      const data = await this.request<{ syncRoomState: MatchRoom }>(
        `mutation($roomId: ID!, $role: String!, $stateJson: String!, $score: Int, $status: String) {
          syncRoomState(roomId: $roomId, role: $role, stateJson: $stateJson, score: $score, status: $status) {
            id gameId hostName guestName status hostScore guestScore hostState guestState hostSignal guestSignal createdAt updatedAt
          }
        }`,
        { roomId: normalizedId, role, stateJson, score, status }
      );
      return data.syncRoomState;
    } catch {
      return null;
    }
  }

  async postRoomSignal(
    roomId: string,
    role: 'host' | 'guest',
    signalJson: string
  ): Promise<MatchRoom | null> {
    const normalizedId = roomId.trim().toUpperCase();
    if (normalizedId.startsWith('LOCAL-')) return null;
    try {
      const data = await this.request<{ postRoomSignal: MatchRoom }>(
        `mutation($roomId: ID!, $role: String!, $signalJson: String!) {
          postRoomSignal(roomId: $roomId, role: $role, signalJson: $signalJson) {
            id hostSignal guestSignal updatedAt
          }
        }`,
        { roomId: normalizedId, role, signalJson }
      );
      return data.postRoomSignal;
    } catch {
      return null;
    }
  }

  closeRoom(roomId: string): void {
    const normalizedId = roomId.trim().toUpperCase();
    this.rooms.update((list) => list.filter((r) => r.id.toUpperCase() !== normalizedId));
    if (!normalizedId.startsWith('LOCAL-')) {
      void this.request<{ closeRoom: boolean }>(
        `mutation($roomId: ID!) { closeRoom(roomId: $roomId) }`,
        { roomId: normalizedId }
      ).catch(() => undefined);
    }
  }

  private loadLocalUsers(): LocalUserRecord[] {
    try {
      const raw = safeGetStorage(LOCAL_USERS_DB_KEY);
      return raw ? (JSON.parse(raw) as LocalUserRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveLocalUsers(users: LocalUserRecord[]): void {
    safeSetStorage(LOCAL_USERS_DB_KEY, JSON.stringify(users));
  }

  async register(username: string, password: string): Promise<string | null> {
    const clean = username.trim();
    if (!clean || !password) {
      return 'Enter a username and password.';
    }
    try {
      const data = await this.request<{ register: { token: string; user: AuthUser } }>(
        `mutation($input: RegisterInput!) {
          register(input: $input) { token user { id username email } }
        }`,
        { input: { username: clean, password } }
      );
      this.startSession(data.register.user, data.register.token);
      return null;
    } catch (err) {
      if (err instanceof Error && err.name === 'GraphqlAppError') {
        return err.message;
      }
      this.serverStatus.set('offline');
      const existing = this.loadLocalUsers();
      const lower = clean.toLowerCase();
      if (lower === 'vladplayer' || existing.some((u) => u.username.toLowerCase() === lower)) {
        return 'Username already exists.';
      }
      const created: LocalUserRecord = { id: `local-${Date.now()}`, username: clean, password };
      this.saveLocalUsers([...existing, created]);
      const user: AuthUser = { id: created.id, username: created.username };
      this.startSession(user);
      return null;
    }
  }

  async login(username: string, password: string): Promise<string | null> {
    const clean = username.trim();
    if (!clean || !password) {
      return 'Enter a username and password.';
    }
    try {
      const data = await this.request<{ login: { token: string; user: AuthUser } }>(
        `mutation($input: LoginInput!) {
          login(input: $input) { token user { id username email } }
        }`,
        { input: { username: clean, password } }
      );
      this.startSession(data.login.user, data.login.token);
      return null;
    } catch (err) {
      if (err instanceof Error && err.name === 'GraphqlAppError') {
        return err.message;
      }
      this.serverStatus.set('offline');
      const lower = clean.toLowerCase();
      if (lower === 'vladplayer' && password === 'demo1234') {
        const fallbackUser: AuthUser = { id: 'demo-local', username: 'VladPlayer' };
        this.startSession(fallbackUser);
        return null;
      }
      const localMatch = this.loadLocalUsers().find(
        (u) => u.username.toLowerCase() === lower && u.password === password
      );
      if (localMatch) {
        const user: AuthUser = { id: localMatch.id, username: localMatch.username };
        this.startSession(user);
        return null;
      }
      return 'Invalid username or password.';
    }
  }

  logout(): void {
    this.sessionToken = null;
    this.currentUser.set(null);
    this.playerName.set('GuestPlayer');
    safeRemoveStorage(LOCAL_USER_KEY);
  }
}
