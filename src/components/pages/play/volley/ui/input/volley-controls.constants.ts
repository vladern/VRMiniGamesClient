import type { ControlLine, StripPlace } from '../../../../../shared/vr-menu/vr-menu.types';

/** How to play with a headset, for the card before the match. */
export const VOLLEY_CONTROLS: readonly ControlLine[] = [
  ['YOUR HAND', 'Is the paddle. Push: smash. Sweep: curve'],
  ['TRIGGER', 'Play with this hand'],
  ['GRIP', 'Set the height of the table'],
];
/** Over the head of the rival. */
export const STRIP_PLACE: StripPlace = { x: 0, y: 2.8, z: -3.6, widthM: 2 };
