/** How bright the lamps of the room are in each moment. With the 0.04 of the design the walls could still be seen during the film. */
export const HOUSE_LIGHTS = { open: 1, paused: 0.3, film: 0.004 } as const;

/** Seconds from full light to the film. */
const DIMMING = { down: 4, up: 1.8 };

/** Moves the lights a little towards where they should be. Eyes judge light by ratios, so the change is even to them. */
export function dimLights(level: number, goal: number, seconds: number): number {
  const range = Math.log(HOUSE_LIGHTS.open / HOUSE_LIGHTS.film);
  const step = (range * seconds) / (goal < level ? DIMMING.down : DIMMING.up);
  const from = Math.log(level);
  const to = Math.log(goal);
  return Math.abs(to - from) <= step ? goal : Math.exp(from + Math.sign(to - from) * step);
}
