import type { HatName, PersonName } from '../../../domain/company/company.types';
import type { Seat } from '../../../domain/room/seat.types';

export type PanelView = 'main' | 'screen' | 'seats' | 'look';

export type IconName = 'play' | 'pause' | 'back' | 'forward' | 'minus' | 'plus';

/** Everything the panel shows. */
export interface PanelState {
  view: PanelView;
  title: string;
  /** Takes the place of the title while there is something to say. */
  message: string;
  /** Seconds. A photo has no duration. */
  position: number;
  duration: number;
  wantsPlay: boolean;
  isRelief: boolean;
  /** 0 to 1. */
  intensity: number;
  swapEyes: boolean;
  /** Whether the film is waiting for its depth and could start without the rest. */
  canStart: boolean;
  /** What the button that changes the subtitles says, or empty if the film has none. */
  captions: string;
  hasCaptionsOn: boolean;
  seat: Seat;
  /** Whether there is popcorn and a drink at the seat. */
  hasSnacks: boolean;
  person: PersonName;
  hat: HatName;
  /** Null with nobody to talk to. */
  hasMic: boolean | null;
  /** The seats of the others, with their names. */
  others: readonly { seat: Seat; name: string }[];
}

/** What can be pressed. A slider and a seat come with their value. */
export type PanelAction =
  | { id: 'play' | 'start' | 'back' | 'forward' | 'relief' | 'swap' | 'captions' | 'captions-on' | 'leave' | 'snacks' | 'mic' | 'recentre' | 'smaller' | 'larger' | 'farther' | 'nearer' }
  | { id: 'view'; view: PanelView }
  | { id: 'seek' | 'intensity'; value: number }
  | { id: 'person'; person: PersonName }
  | { id: 'hat'; hat: HatName }
  | { id: 'seat'; seat: Seat };

export interface PanelControl {
  kind: 'button' | 'slider' | 'seat';
  /** In the pixels of the panel, from its top left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  icon?: IconName;
  /** A slider from 0 to 1. */
  value?: number;
  isOn?: boolean;
  isMain?: boolean;
  /** Only to be seen. */
  isTaken?: boolean;
  /** What it does at a point from 0 to 1 along it. */
  act(along: number): PanelAction;
}

export interface PanelText {
  text: string;
  x: number;
  y: number;
  align: 'left' | 'center' | 'right';
  isMuted?: boolean;
  isTitle?: boolean;
  /** Longer texts are cut. */
  width?: number;
}

export interface PanelLayout {
  height: number;
  controls: PanelControl[];
  texts: PanelText[];
}
