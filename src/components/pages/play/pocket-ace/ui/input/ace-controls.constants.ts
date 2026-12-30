import type { ControlLine, StripPlace } from '../../../../../shared/vr-menu/vr-menu.types';

/** How to play with a headset, for the card before the run. */
export const ACE_CONTROLS: readonly ControlLine[] = [
  ['RIGHT HAND', 'Is the ship. It fires by itself'],
  ['TRIGGER', 'Special attack, when it is ready'],
  ['DODGE', 'Only the red core can be hit'],
];
export const STRIP_PLACE: StripPlace = { x: 0, y: 2.9, z: -3.4, widthM: 1.9 };
