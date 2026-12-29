import type { Colour } from '../snacks/shape-parts.types';

/** One for each person of a room. */
const COLOURS: readonly Colour[] = [[0.72, 0.17, 0.1], [0.04, 0.4, 0.4], [0.78, 0.42, 0.05], [0.32, 0.17, 0.66]];

export const personColour = (id: number): Colour => COLOURS[id % COLOURS.length];
