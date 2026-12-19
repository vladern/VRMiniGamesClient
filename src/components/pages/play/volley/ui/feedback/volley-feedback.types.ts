/** The parts of the 3D scene that react to the game. */
export interface VolleyStage {
  showShockwave: (x: number, z: number, color: string, now: number) => void;
  cheer: (amount: number) => void;
}

export interface Callout {
  text: string;
  color: string;
}
