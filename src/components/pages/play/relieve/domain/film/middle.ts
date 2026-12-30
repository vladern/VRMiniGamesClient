/** The value with half of the others below it, or with another share of them. */
export function middle(values: readonly number[], share = 0.5): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length * share)];
}
