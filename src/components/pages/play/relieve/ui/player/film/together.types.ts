import type { PartyGuest } from '../../../application/together/party-guest';
import type { PartyHost } from '../../../application/together/party-host';
import type { HostPace } from '../../../domain/together/together.types';

/** This side of the room. */
export type Companion = PartyHost | PartyGuest;

/** What the room needs from the film that is on. */
export interface TogetherReel {
  readonly video: Pick<HTMLVideoElement, 'currentTime' | 'playbackRate' | 'seeking'>;
  play(): void;
  pause(): void;
  startNow(): void;
  seek(time: number): void;
  setWantsPlay(wantsPlay: boolean): void;
  /** Whether it could be playing. */
  isReady(): boolean;
  pace(): HostPace;
}
