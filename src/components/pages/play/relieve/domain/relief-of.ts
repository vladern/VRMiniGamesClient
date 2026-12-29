/** How much depth there is in a map, from 0 for a wall to about 1 for half of it near and half of it far. */
export function reliefOf(map: Uint8Array): number {
  let sum = 0;
  let squares = 0;
  for (const value of map) {
    sum += value;
    squares += value * value;
  }
  const mean = sum / map.length;
  return Math.sqrt(Math.max(0, squares / map.length - mean * mean)) / 127.5;
}
