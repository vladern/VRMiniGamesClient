import type { PocketAceState } from '../domain/pocket-ace.types';
import type { RunChoice } from './run-choices.types';

const ARCADE: RunChoice = { label: 'Mode: Arcade, one hit', mode: 'arcade', sector: 0 };

/** The runs that can start now. The first one repeats what was being played, from the sector that it got to. */
export function runChoices({ mode, sector, status }: Pick<PocketAceState, 'mode' | 'sector' | 'status'>): RunChoice[] {
  const campaign: RunChoice = { label: 'Mode: Campaign', mode: 'campaign', sector: 0 };
  if (mode === 'arcade') return [ARCADE, campaign];
  if (sector === 0 || status === 'victory') return [campaign, ARCADE];
  return [{ label: `Mode: Campaign, sector ${sector + 1}`, mode, sector }, campaign, ARCADE];
}
