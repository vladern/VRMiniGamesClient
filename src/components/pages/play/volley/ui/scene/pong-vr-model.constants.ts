import { TABLE_HALF_L } from '../../domain/table-pong.constants';

/** Gap between the player (rig origin) and the near edge of the table, in meters. */
export const TABLE_NEAR_GAP = 0.32;

/** World z of the table center. Table space z = world z - TABLE_CENTER_Z. */
export const TABLE_CENTER_Z = -(TABLE_NEAR_GAP + TABLE_HALF_L);

export const DEFAULT_TABLE_TOP_Y = 0.8;
export const MIN_TABLE_TOP_Y = 0.5;
export const MAX_TABLE_TOP_Y = 1.3;

/** The paddle sits this far below the controller grip when the table height is recalibrated. */
export const HAND_ABOVE_TABLE = 0.05;
