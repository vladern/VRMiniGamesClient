import type { MultiplayerGameId, MultiplayerRole } from '../../domain/room/match.types';
import type { RoomFinder } from '../rooms/room-finder';
import { ROOM_GONE_AFTER_MS, ROOM_KEEP_ALIVE_MS } from './match-session.constants';
import type { RoomWatcherEvents } from './room-watcher.types';

const BACKUP_POLL_MS = 2000;
const POLL_MS: Record<MultiplayerGameId, number> = { 'cyber-pong': 140, 'neon-tetris': 260, 'volt-bow': 200 };

/** Follows a room on the server: reads it often and keeps it alive while the host waits. */
export class RoomWatcher {
  private roomId: string | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private missingSince: number | null = null;

  constructor(
    private readonly rooms: Pick<RoomFinder, 'fetch'>,
    private readonly events: RoomWatcherEvents
  ) {}

  start(roomId: string, gameId: MultiplayerGameId, role: MultiplayerRole): void {
    this.roomId = roomId;
    let lastPollAt = 0;
    const poll = setInterval(() => {
      const now = Date.now();
      if (this.events.hasDirectChannel() && now - lastPollAt < BACKUP_POLL_MS) return;
      lastPollAt = now;
      void this.poll(roomId);
    }, POLL_MS[gameId]);
    this.timers.push(poll);
    void this.poll(roomId);
    // The server drops waiting rooms nobody touches, and waiting alone sends nothing.
    if (role === 'host') this.timers.push(setInterval(() => this.events.onKeepAlive(), ROOM_KEEP_ALIVE_MS));
  }

  stop(): void {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    this.roomId = null;
    this.missingSince = null;
  }

  private async poll(roomId: string): Promise<void> {
    const room = await this.rooms.fetch(roomId);
    if (room === undefined || this.roomId !== roomId) return;
    this.trackMissing(room === null);
    if (room) this.events.onRoom(room);
  }

  private trackMissing(isMissing: boolean): void {
    if (!isMissing) {
      this.missingSince = null;
      this.events.onMissing(false);
      return;
    }
    this.missingSince ??= Date.now();
    if (Date.now() - this.missingSince >= ROOM_GONE_AFTER_MS) this.events.onMissing(true);
  }
}
