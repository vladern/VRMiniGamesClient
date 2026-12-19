import { runRank, runReport } from '../../domain/ablast-report';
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
  const panel = context.inVr ? visorPanel(state, context.canRestart) : null;
  const boss = bossStatus(state.enemies);
  return {
    boot: bootLevel(state.status === 'playing', panel !== null, context),
    accent: context.accent,
    playing: state.status === 'playing',
    shield: state.health,
    maxShield: state.maxHealth,
    score: state.score,
    combo: state.combo,
    sector: SECTORS[state.sector].name,
    wave: state.wave,
    maxWaves: state.maxWaves,
    left: state.waveEnemiesLeft,
    weapon: visorWeapon(state, context),
    boss: boss && { name: boss.name, pct: boss.health, marks: boss.marks, shielded: boss.shielded },
    message: context.message,
    hint: context.hint,
    panel,
  };
}

function bootLevel(playing: boolean, hasPanel: boolean, { reducedMotion, onForS }: VisorContext): number {
  if (hasPanel) return 1;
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

/** Menu and results for the headset; on a flat screen the page overlay shows them. */
function visorPanel(state: AblastState, canRestart: boolean): VisorModel['panel'] {
  switch (state.status) {
    case 'menu':
      return {
        title: 'A-BLAST',
        color: SECTORS[0].accent,
        rank: null,
        rows: [
          ['SECTORS', '3'],
          ['BOSSES', '3'],
          ['SHOOT CORES', 'NEW WEAPONS'],
          ['DODGE', 'MOVE OR STICK'],
        ],
        prompt: 'PULL TRIGGER TO LAUNCH',
      };
    case 'gameover':
      return {
        title: 'SHIELDS DEPLETED',
        color: '#ff4d6d',
        rank: null,
        rows: runReport(state),
        prompt: canRestart ? 'PULL TRIGGER TO RETRY' : '',
      };
    case 'victory':
      return {
        title: 'MISSION COMPLETE',
        color: '#ffb703',
        rank: runRank(state),
        rows: runReport(state),
        prompt: canRestart ? 'PULL TRIGGER TO PLAY AGAIN' : '',
      };
    default:
      return null;
  }
}
