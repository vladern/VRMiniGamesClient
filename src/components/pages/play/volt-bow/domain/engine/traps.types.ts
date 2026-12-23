import type { TrapId } from '../volt-bow.types';

/** Seconds since each trap was set off; null while it can still be. */
export type Traps = Record<TrapId, number | null>;
