import type { Announcement } from '../feedback/ablast-announcer.types';

/** What the visor needs to know besides the state of the game. */
export interface VisorContext {
  inVr: boolean;
  reducedMotion: boolean;
  /** Accent color of the scenery on screen. */
  accent: string;
  /** Seconds since the run started. */
  onForS: number;
  /** False right after a run ends, while the trigger is ignored. */
  canRestart: boolean;
  message: Announcement | null;
  hint: string | null;
}
