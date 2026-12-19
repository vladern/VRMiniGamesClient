import type { PocketAceState } from '../../domain/pocket-ace.types';

export type MenuAction = 'campaign' | 'retry' | 'arcade' | 'resume' | 'music' | 'sound' | 'leave-vr' | 'menu';

export interface MenuOption {
  readonly action: MenuAction;
  readonly label: string;
}

/** What the menu shows now: the same one on the flat page and in the headset. */
export interface Menu {
  readonly title: string;
  readonly note: string;
  readonly options: readonly MenuOption[];
}

export interface MenuContext {
  readonly state: PocketAceState;
  readonly isPaused: boolean;
  readonly isMusicOn: boolean;
  readonly isSoundOn: boolean;
  readonly isInVr: boolean;
}
