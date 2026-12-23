import type { Vec3, VoltBowState } from '../../domain/volt-bow.types';
import type { BoardText } from '../feedback/board-text.types';
import type { BowHold } from '../input/bow-hold.types';

/** Everything the scene shows in one frame. */
export interface VoltBowFrame {
  state: VoltBowState;
  hold: BowHold | null;
  board: BoardText;
  /** Help that floats over the street, in the headset. */
  hint: readonly string[];
  /** Path of the arrow, on a flat screen. */
  dots: readonly Vec3[];
  eye: Vec3;
  nowS: number;
  /** 0 while the game is paused. */
  dt: number;
}
