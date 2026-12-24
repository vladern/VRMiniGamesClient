import type { ArcherPose } from '../../domain/coop/coop.types';

/** The other player, as the scene draws them. */
export interface Partner {
  name: string;
  /** 0 is the host. */
  seat: number;
  pose: ArcherPose;
  /** Seconds until their bowl burns again. */
  bowlS: number;
}

/** The part of the online match that a co-op run needs. */
export interface CoopChannel {
  role(): 'host' | 'guest' | null;
  status(): string;
  opponentName(): string;
  opponentState(): Record<string, unknown> | null;
  sendState(state: Record<string, unknown>, score?: number): void;
}

/** What both sides put in every packet. */
export interface CoopPacket {
  /** Changes when a player loads the page again. */
  id: number;
  /** Clock of the sender. */
  t: number;
  /** The last clock it got from the other side, and how long ago: with it each side knows the delay. */
  echo: readonly [number, number] | null;
  isPaused: boolean;
  bowlS: number;
  pose: readonly number[];
  /** Host: the run, and what has just happened. */
  run?: unknown;
  events?: readonly (readonly number[])[];
  /** Host: number of the last shot of the guest that it has. */
  got?: number;
  /** Guest: shots that the host may not have yet: number, seconds since then, and the shot. */
  shots?: readonly (readonly number[])[];
}

export interface CoopFrame {
  dt: number;
  nowS: number;
  pose: ArcherPose;
  isPaused: boolean;
}
