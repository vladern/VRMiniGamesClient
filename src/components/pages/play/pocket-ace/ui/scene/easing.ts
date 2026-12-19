export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 0 to 1, going a little past 1 before it settles. */
export function popIn(t: number): number {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.7 * x ** 3 + 1.7 * x ** 2;
}

/** 1 at the start and 0 at the end, fast at first. */
export function settle(t: number): number {
  return (1 - clamp(t, 0, 1)) ** 2;
}

/** Share of the way to a target to cover this frame, the same at any frame rate. */
export function follow(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
