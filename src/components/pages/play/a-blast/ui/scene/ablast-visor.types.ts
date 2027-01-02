export interface VisorModel {
  /** 0..1 power-up animation. */
  boot: number;
  accent: string;
  playing: boolean;
  shield: number;
  maxShield: number;
  /** Shots the deflector can still stop. */
  deflector: { charges: number; max: number; up: boolean };
  score: number;
  combo: number;
  sector: string;
  wave: number;
  maxWaves: number;
  left: number;
  /** `top`: name it in the upper corner, because the gun on a flat screen always covers the lower one. */
  weapon: { label: string; color: string; frac: number; secs: number; top: boolean };
  boss: { name: string; pct: number; marks: number[]; shielded: boolean; tip: string } | null;
  message: { title: string; sub: string; color: string } | null;
  hint: string | null;
}
