import type { ReflectedRoom } from '../../../../../shared/aframe/reflections.types';
import type { AblastSector } from './ablast-sectors.types';

const rooms = new Map<string, ReflectedRoom>();

/** Lights that the metal reflects in a sector: its planet below, its neon at the sides and a white star behind the player. */
export function sectorRoom({ name, accent, fill }: AblastSector): ReflectedRoom {
  const known = rooms.get(name);
  if (known) return known;
  const room: ReflectedRoom = {
    shell: '#141a30',
    panels: [
      { color: '#ffffff', power: 9, at: [2.5, 5, 2], size: [3.4, 0.1, 2.4] },
      { color: '#dfe8ff', power: 5, at: [-2, 3.6, 5.4], size: [3.5, 1.2, 0.1] },
      { color: fill, power: 1.6, at: [0, -4.6, -4], size: [11, 0.1, 5] },
      { color: accent, power: 5, at: [-5.6, 0.8, 0], size: [0.1, 0.5, 8] },
      { color: accent, power: 5, at: [5.6, 0.8, 0], size: [0.1, 0.5, 8] },
      { color: accent, power: 4, at: [0, 0.6, -5.6], size: [8, 0.35, 0.1] },
      { color: '#ff2e97', power: 3, at: [-5, 3.2, -3], size: [0.1, 1.6, 2] },
    ],
  };
  rooms.set(name, room);
  return room;
}
