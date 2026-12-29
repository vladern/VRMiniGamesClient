import type { PartyLine } from '../../domain/ports/film-rooms.port';

/** A connection that isn't open yet. */
export interface NewLine extends PartyLine {
  readonly opened: Promise<void>;
  offer(): Promise<string>;
  answer(offer: string): Promise<string>;
  accept(answer: string): Promise<void>;
  /** Hands over what arrived while nobody listened. */
  listen(): void;
}

/** What both sides leave for each other on the server. */
export interface Signal {
  /** Which offer it is, or which one it answers. */
  id: string;
  sdp: string;
}
