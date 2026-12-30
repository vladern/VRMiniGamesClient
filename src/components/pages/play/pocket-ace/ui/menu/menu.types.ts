import type { PocketAceState } from '../../domain/pocket-ace.types';

export type MenuAction = 'campaign' | 'retry' | 'arcade' | 'resume' | 'music' | 'sound' | 'menu';

export interface MenuOption {
  readonly action: MenuAction;
  readonly label: string;
}

/** What the menu of the flat page shows now. The headset has the menu that all the games share. */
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
}
