export type AblastWeaponId = 'pulse' | 'spread' | 'rapid' | 'rail';

export interface AblastWeaponSpec {
  id: AblastWeaponId;
  label: string;
  cooldown: number;
  bolts: number;
  fanDeg: number;
  damage: number;
  speed: number;
  radius: number;
  pierce: boolean;
  color: string;
  ttl: number;
}
