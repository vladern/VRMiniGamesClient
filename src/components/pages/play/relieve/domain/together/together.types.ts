import type { Caption } from '../captions/caption.types';
import type { Presence } from '../company/company.types';
import type { DepthSpan } from '../film/depth-span.types';
import type { FrameLayout } from '../film/frame-layout.types';
import type { ShotStart } from '../film/shot.types';
import type { Preparation } from '../watched/preparation.types';

/** The film a room watches, as the host announces it. */
export interface RoomFilm {
  /** Goes up every time the host puts one on. */
  number: number;
  /** The same for the same file, so that nobody downloads it twice. */
  id: string;
  title: string;
  layout: FrameLayout;
  /** The demo comes with Volt Cinema, so everybody has it already. */
  from: 'file' | 'demo';
  /** Bytes of the file, and its kind. */
  size: number;
  type: string;
  /** Depth maps the host keeps at most. */
  mapRoom: number;
}

export interface NamedCaptions {
  name: string;
  captions: readonly Caption[];
}

/** What the player of the host is doing. */
export interface HostPace {
  /** Whether it plays, or will as soon as everybody can. */
  wantsPlay: boolean;
  runs: boolean;
  /** Seconds. */
  position: number;
  preparation: Preparation | null;
  /** Whether the film gets depth from the AI of the host. */
  hasDepth: boolean;
  /** All the depth there will be is made. */
  isDone: boolean;
}

/** The same on its way to the others. */
export interface Pace extends HostPace {
  film: number;
  /** Maps made since the host last threw them away. */
  maps: number;
}

export interface NamedPerson {
  /** 0 is the host. */
  id: number;
  name: string;
}

/** What somebody presses. The host does it for everybody. */
export type Wish = { do: 'play' | 'pause' | 'start-now' } | { do: 'seek'; time: number };

/** Short messages, which mustn't wait behind the film. */
export type Talk =
  | { kind: 'hello'; name: string }
  /** Everybody in the room, and which of them it is told to. */
  | { kind: 'people'; you: number; people: NamedPerson[] }
  /** How somebody looks right now. */
  | { kind: 'here'; who: number; here: Presence }
  | { kind: 'pace'; pace: Pace }
  /** From a guest. `share` is how much of the film has arrived. */
  | { kind: 'ready'; film: number; isReady: boolean; share: number }
  /** A guest asks for the file. */
  | { kind: 'want'; film: number }
  | { kind: 'wish'; wish: Wish }
  | { kind: 'ping'; at: number }
  | { kind: 'pong'; at: number };

/** One map with all that is needed to use it. */
export interface DepthNote {
  time: number;
  shot: ShotStart | null;
  span: DepthSpan;
  width: number;
  height: number;
}

/** What each heavy message carries. */
export type ParcelHeader =
  | { kind: 'film'; film: RoomFilm | null }
  | { kind: 'piece'; film: number }
  | { kind: 'depth'; film: number; note: DepthNote }
  /** The host threw the maps away. */
  | { kind: 'forget'; film: number };

export interface Parcel {
  header: ParcelHeader;
  body: Uint8Array<ArrayBuffer>;
}

/** A map that arrived, with the small copy of its frame. */
export interface ArrivedDepth extends DepthNote {
  data: Uint8Array<ArrayBuffer>;
  picture: Uint8Array<ArrayBuffer>;
}

/** Somebody in the room. */
export interface Person {
  name: string;
  isReady: boolean;
  /** How much of the film has arrived, from 0 to 1. */
  share: number;
}
