export type RoomRole = 'host' | 'guest';
export type RoomStatus = 'WAITING' | 'PLAYING' | 'FINISHED';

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
