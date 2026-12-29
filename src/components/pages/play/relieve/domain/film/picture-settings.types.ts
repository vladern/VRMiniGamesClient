/** What the viewer has on: coloured glasses, a 3D screen, or nothing. */
export type OutputMode = 'red-cyan' | 'red-green' | 'side-by-side' | 'flat';

/** Everything the viewer can change without stopping the film. */
export interface PictureSettings {
  /** How a normal screen shows it. The headset gives each eye its own picture and doesn't need it. */
  mode: OutputMode;
  /** Coloured glasses only: gives up colour, so strong reds don't flicker between the eyes. */
  isGrey: boolean;
  /** Side by side only: each view at half its width, as 3D TVs expect. */
  isSqueezed: boolean;
  /** Headset only. On a normal screen `mode` tells. */
  isRelief: boolean;
  /** 0 to 1. */
  intensity: number;
  /** Depth (0 far, 1 near) that sits exactly on the screen. */
  screenPlane: number;
  swapEyes: boolean;
}
