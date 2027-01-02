import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { FLASH_LOOKS } from './flash-tongues.constants';
import type { FlashTongue } from './flash-tongues.types';

const RAD = Math.PI / 180;

/** A number from 0 to 1 that looks random and is always the same for the same shot. */
function chance(shot: number, i: number): number {
  const n = Math.sin(shot * 127.1 + i * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** The flames of one shot. Every shot has a different crown; the jets always follow the shots. */
export function flashTongues(weapon: AblastWeaponId, shot: number): FlashTongue[] {
  const look = FLASH_LOOKS[weapon];
  const turn = chance(shot, 0) * Math.PI * 2;
  const tongues: FlashTongue[] = [];
  for (let i = 0; i < look.jets; i++) {
    const a = look.jets > 1 ? (i / (look.jets - 1) - 0.5) * look.jetFanDeg * RAD : 0;
    tongues.push({
      dir: [Math.sin(a), 0, -Math.cos(a)],
      length: look.jetLength * (0.85 + 0.3 * chance(shot, 10 + i)),
      width: look.jetWidth,
      power: 1,
      seed: chance(shot, 20 + i),
    });
  }
  for (let i = 0; i < look.petals; i++) {
    const around = turn + ((i + 0.5 * (chance(shot, 30 + i) - 0.5)) / look.petals) * Math.PI * 2;
    const open = look.petalDeg * (0.8 + 0.35 * chance(shot, 40 + i)) * RAD;
    tongues.push({
      dir: [Math.cos(around) * Math.sin(open), Math.sin(around) * Math.sin(open), -Math.cos(open)],
      length: look.petalLength * (0.6 + 0.6 * chance(shot, 50 + i)),
      width: look.petalWidth,
      power: 0.8,
      seed: chance(shot, 60 + i),
    });
  }
  return tongues;
}
