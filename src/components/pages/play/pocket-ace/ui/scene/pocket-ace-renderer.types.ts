import type { PocketAceState, Vec3 } from '../../domain/pocket-ace.types';

/** Everything needed to draw one frame. */
export interface PocketAceFrame {
  readonly state: PocketAceState;
  readonly nowS: number;
  readonly dt: number;
  /** Where the player looks. */
  readonly gaze: Vec3;
  /** Volumes of the music, low notes first, from 0 to 1; null without music. */
  readonly levels: readonly number[] | null;
  /** Small line and big text of the LED wall. */
  readonly hud: string;
  readonly title: string;
}
