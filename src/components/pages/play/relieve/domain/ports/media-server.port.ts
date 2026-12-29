import type { FrameLayout } from '../film/frame-layout.types';
import type { ConnectionResult, NearbySearch } from '../library/connection.types';
import type { LibraryHome, LibraryItem, LibraryPage } from '../library/library.types';

export interface QuickCode {
  code: string;
  secret: string;
}

export interface PlayableCaptions {
  name: string;
  url: string;
}

/** How a film of the server can be played in this browser. */
export interface PlayableFilm {
  url: string;
  /** Whether the server converts it on the way, and sends it in pieces. */
  isConverted: boolean;
  layout: FrameLayout;
  captions: PlayableCaptions[];
  /** Position in `captions` of the ones the server would put on, or -1. */
  chosen: number;
  report(moment: 'playing' | 'progress' | 'stopped', position: number, isPaused: boolean): void;
}

/** A Jellyfin server and the account of the viewer in it. */
export interface MediaServer {
  /** The one that was connected before, or empty. */
  readonly address: string;
  readonly isSignedIn: boolean;
  /** Looks for servers in the home network. The browser may ask the viewer first. */
  find(stop: AbortSignal): Promise<NearbySearch>;
  check(address: string): Promise<ConnectionResult>;
  /** Null when the server has Quick Connect turned off. */
  askForCode(): Promise<QuickCode | null>;
  /** Signs in if somebody has typed the code in another device. `expired` asks for a new one. */
  redeem(secret: string): Promise<'waiting' | 'expired' | 'done'>;
  signIn(name: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  home(): Promise<LibraryHome>;
  open(folder: LibraryItem, start: number): Promise<LibraryPage>;
  search(text: string): Promise<LibraryPage>;
  play(item: LibraryItem): Promise<PlayableFilm>;
}
