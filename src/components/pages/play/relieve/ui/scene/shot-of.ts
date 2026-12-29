import type { StoredDepth } from './depth-store.types';

/** The map that starts the shot `map` belongs to, or the oldest one there is of it. */
export function shotOf(maps: readonly StoredDepth[], map: StoredDepth): StoredDepth {
  let index = maps.indexOf(map);
  while (index > 0 && !maps[index].shot) index--;
  return maps[Math.max(0, index)] ?? map;
}
