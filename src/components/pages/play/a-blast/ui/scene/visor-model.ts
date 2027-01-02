import { MAX_DEFLECTOR_CHARGES, deflectorCharges } from '../../domain/ablast-deflector';
import { weaponSpec } from '../../domain/ablast-weapons';
import { WEAPON_DURATION_S } from '../../domain/ablast-weapons.constants';
import type { AblastState } from '../../domain/ablast.types';
import { bossStatus } from '../boss-status';
import { SECTORS } from './ablast-sectors.constants';
import type { VisorModel } from './ablast-visor.types';
import type { VisorContext } from './visor-model.types';

const BOOT_S = 0.9;
const BOOT_STEPS = 20;

/** Everything the visor draws for this moment. */
export function visorModel(state: AblastState, context: VisorContext): VisorModel {
  const boss = bossStatus(state.enemies);
  return {
    boot: bootLevel(state.status === 'playing', context),
    accent: context.accent,
    playing: state.status === 'playing',
    shield: state.health,
    maxShield: state.maxHealth,
    deflector: { charges: deflectorCharges(state.deflectorEnergy), max: MAX_DEFLECTOR_CHARGES, up: state.deflectorUp },
    score: state.score,
    combo: state.combo,
    sector: SECTORS[state.sector].name,
    wave: state.wave,
    maxWaves: state.maxWaves,
    left: state.waveEnemiesLeft,
    weapon: visorWeapon(state, context),
    boss: boss && { name: boss.name, pct: boss.health, marks: boss.marks, shielded: boss.shielded, tip: boss.tip },
    message: context.message,
    hint: context.hint,
  };
}

function bootLevel(playing: boolean, { reducedMotion, onForS }: VisorContext): number {
  if (!playing) return 0;
  return reducedMotion ? 1 : Math.round(Math.min(1, onForS / BOOT_S) * BOOT_STEPS) / BOOT_STEPS;
}

function visorWeapon(state: AblastState, { accent, inVr }: VisorContext): VisorModel['weapon'] {
  const { label, color } = weaponSpec(state.weapon);
  return {
    label,
    color: state.weapon === 'pulse' ? accent : color,
    frac: state.weaponTimer > 0 ? state.weaponTimer / WEAPON_DURATION_S : 1,
    secs: Math.ceil(state.weaponTimer),
    top: !inVr,
  };
}
