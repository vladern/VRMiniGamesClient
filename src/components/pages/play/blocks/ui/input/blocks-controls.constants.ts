import type { ControlLine, StripPlace } from '../../../../../shared/vr-menu/vr-menu.types';

/** How to play with a headset, for the card before the first round. */
export const BLOCKS_CONTROLS: readonly ControlLine[] = [
  ['TRIGGER', 'Hold to grab. Flick down to slam'],
  ['STICK', 'Move and turn the block'],
  ['A AND B', 'Turn it, drop it'],
];
/** At the foot of the board: its top is already 30 degrees up, and the neon sign is there. */
export const STRIP_PLACE: StripPlace = { x: 0, y: 0.22, z: -2.85, widthM: 2.2 };
