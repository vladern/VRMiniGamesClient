import type { ControlLine, StripPlace } from '../../../../../shared/vr-menu/vr-menu.types';

/** How to play with a headset, for the card before the run. */
export const BOW_CONTROLS: readonly ControlLine[] = [
  ['TRIGGER', 'Hold: take the string. Let go: shoot'],
  ['GRIP', 'Pass the bow to the other hand'],
  ['THE GONG', 'Shoot it to begin'],
];
export const STRIP_PLACE: StripPlace = { x: 0, y: 3.3, z: -5.5, widthM: 2.8 };
