import type { MatchSession } from '../../../../../shared/application/match/match-session';

/** The names an online match shows. */
export type MatchNames = Pick<MatchSession, 'role' | 'localName' | 'opponentName' | 'hostName' | 'guestName'>;
/** What the status panel tells about the room. */
export type RoomStatus = Pick<MatchSession, 'status' | 'roomId' | 'roomExpired'>;
