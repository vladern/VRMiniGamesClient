import type { PortalHost } from '../portals/portals.types';

export type Moment = 'ready' | 'playing' | 'over';

/** A row of the start card: what to press, or do, and what happens. */
export type ControlLine = readonly [control: string, does: string];

/** The strip of data that every game shows: where the player is, the points and what is left. */
export interface StripData {
  left: string;
  score: string;
  right: string;
  /** Draws a bar after the text, 0 to 1. */
  fill?: number;
}

export interface StripPlace {
  x: number;
  y: number;
  z: number;
  widthM: number;
}

/** What a run ends with. `score` is what the card shows, in big. */
export interface RunEnd {
  title: string;
  note: string;
  score: string;
}

/** What the common menu needs from the game on screen. */
export interface MenuHost extends PortalHost {
  controls: readonly ControlLine[];
  /** What the grip does, when the game has its own use for it. */
  gripUse?: string;
  moment(): Moment;
  /** The game runs by itself since the page opens, but nobody has played yet. */
  isUntouched?(): boolean;
  /** Starts a run, also over the one that is on. */
  play(): void;
  end(): RunEnd;
  /** The row of its own that the game has. */
  option?: { label(): string; next(): void };
  /** Saves the run that ended: its place on the list, null when it is further down, or false when it was not saved. */
  save?(): Promise<number | null | false>;
  /** False when there is nothing to save, or somebody else does it. */
  canSave?(): boolean;
  strip?: { place: StripPlace; data(): StripData };
  /** Only games that can be played in a room. */
  room?: { leave(): void; again(): string; onAgain(): void };
}

export type MenuAction =
  | 'play' | 'resume' | 'restart' | 'option' | 'music' | 'sound' | 'portals' | 'leave-vr' | 'leave-room'
  | 'save' | 'tutorial' | 'skip' | 'next' | 'erase' | 'name-done' | 'name-back' | 'none' | `key-${string}`;

export interface CardButton {
  action: MenuAction;
  label: string;
  isMain?: boolean;
  isOff?: boolean;
  /** Columns that it takes; 1 when left out. */
  span?: number;
}

/** Button of the controller that the picture lights. */
export type PictureOf = 'trigger' | 'menu' | 'stick';

export interface Card {
  title: string;
  note: string;
  big?: string;
  lines?: readonly ControlLine[];
  picture?: PictureOf;
  /** Ring that fills around the lit button, 0 to 1. */
  progress?: number;
  rows: readonly (readonly CardButton[])[];
}

export interface PlacedButton extends CardButton {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CardLayout {
  height: number;
  /** Top of each part, in pixels. */
  noteY: number;
  bigY: number;
  linesY: number;
  pictureY: number;
  buttons: readonly PlacedButton[];
}

export interface MenuContext {
  title: string;
  controls: readonly ControlLine[];
  option: string | null;
  isMusicOn: boolean;
  isSoundOn: boolean;
  isRoom: boolean;
  /** What the button to play once more says in a room. */
  again: string;
  isAsking: boolean;
  end: RunEnd | null;
  /** Null when there is nothing to save. */
  save: { label: string; isOff: boolean } | null;
}
