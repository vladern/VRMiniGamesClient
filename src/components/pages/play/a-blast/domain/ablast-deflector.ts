import { DEFLECT_COST } from './ablast.constants';

export const MAX_DEFLECTOR_CHARGES = Math.round(1 / DEFLECT_COST);

/** Shots the deflector can still stop. */
export function deflectorCharges(energy: number): number {
  return Math.max(0, Math.min(MAX_DEFLECTOR_CHARGES, Math.floor(energy / DEFLECT_COST + 1e-6)));
}
