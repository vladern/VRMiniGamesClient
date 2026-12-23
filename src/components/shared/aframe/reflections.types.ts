/** A light of the room that metal reflects. */
export interface ReflectedPanel {
  color: string;
  /** Brightness; 1 is plain white. */
  power: number;
  at: readonly [number, number, number];
  size: readonly [number, number, number];
}

export interface ReflectedRoom {
  /** Color of the walls, the darkest thing metal can show. */
  shell: string;
  panels: readonly ReflectedPanel[];
}
