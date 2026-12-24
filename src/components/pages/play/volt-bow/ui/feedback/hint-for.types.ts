export interface HintContext {
  isInVr: boolean;
  hasShot: boolean;
  /** What lights the arrow on a flat screen; null in a headset, or once the player has done it. */
  lightKey: string | null;
}
