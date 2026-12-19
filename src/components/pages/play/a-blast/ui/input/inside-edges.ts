export const EDGE = 5;

export function insideEdges(percent: number): number {
  return Math.max(EDGE, Math.min(100 - EDGE, percent));
}
