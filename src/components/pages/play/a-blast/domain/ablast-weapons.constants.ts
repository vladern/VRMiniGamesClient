import type { AblastWeaponId, AblastWeaponSpec } from './ablast-weapons.types';

export const WEAPONS: Record<AblastWeaponId, AblastWeaponSpec> = {
  pulse: { id: 'pulse', label: 'PULSE', cooldown: 0.16, bolts: 1, fanDeg: 0, damage: 1, speed: 32, radius: 0.26, pierce: false, color: '#24caff', ttl: 1.6 },
  spread: { id: 'spread', label: 'SPREAD', cooldown: 0.30, bolts: 3, fanDeg: 16, damage: 1, speed: 30, radius: 0.24, pierce: false, color: '#ffb703', ttl: 1.4 },
  rapid: { id: 'rapid', label: 'RAPID', cooldown: 0.08, bolts: 1, fanDeg: 0, damage: 1, speed: 36, radius: 0.2, pierce: false, color: '#ff2e97', ttl: 1.4 },
  rail: { id: 'rail', label: 'RAIL', cooldown: 0.50, bolts: 1, fanDeg: 0, damage: 4, speed: 60, radius: 0.3, pierce: true, color: '#e9e3ff', ttl: 0.9 }
};

export const WEAPON_DURATION_S = 12;
