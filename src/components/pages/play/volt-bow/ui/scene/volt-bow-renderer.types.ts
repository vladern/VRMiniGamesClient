import type { Vec3, VoltBowState } from '../../domain/volt-bow.types';
import type { BoardText } from '../feedback/board-text.types';
import type { BowHold } from '../input/bow-hold.types';
import type { Partner } from '../online/coop-link.types';

/** Everything the scene shows in one frame. */
export interface VoltBowFrame {
  state: VoltBowState;
  hold: BowHold | null;
  /** 0, or 1 for the second player. */
  seat: number;
  partner: Partner | null;
  board: BoardText;
  /** Help that floats over the yard, in the headset. */
  hint: readonly string[];
  /** Big words with fireworks, for a new record. */
  cheer: readonly string[];
  /** Path of the arrow, on a flat screen. */
  dots: readonly Vec3[];
  /** In the headset with the bow drawn: where the arrow would land. */
  aim: Vec3 | null;
  eye: Vec3;
  nowS: number;
  /** 0 while the game is paused. */
  dt: number;
}
