export interface VisorModel {
  /** 0..1 power-up animation. */
  boot: number;
  accent: string;
  playing: boolean;
  shield: number;
  maxShield: number;
  score: number;
  combo: number;
  sector: string;
  wave: number;
  maxWaves: number;
  left: number;
  /** `top`: name it in the upper corner, because the gun on a flat screen always covers the lower one. */
  weapon: { label: string; color: string; frac: number; secs: number; top: boolean };
  boss: { name: string; pct: number; marks: number[]; shielded: boolean } | null;
  message: { title: string; sub: string; color: string } | null;
  hint: string | null;
  /** Full panel for menu, game over and victory. */
  panel: { title: string; color: string; rank: string | null; rows: [string, string][]; prompt: string } | null;
}
