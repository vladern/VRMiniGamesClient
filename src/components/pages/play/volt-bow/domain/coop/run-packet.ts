import { LOOSE_S, STUCK_S } from '../volt-bow.constants';
import type { VoltBowState } from '../volt-bow.types';
import type { RunPacket, SharedRun } from './coop.types';
import * as tuples from './tuples';

/** Arrows on the ground and in the walls are only sent while they are new: the guest remembers them. */
const NEW_S = 1.2;

export function runPacket({ status, wave, score, gate, waiting, breakS, fallenS, archers, raiders, arrows, stuck, loose, traps, lanterns, batteries }: VoltBowState): RunPacket {
  return {
    status, wave, score, gate, waiting, breakS, fallenS, archers, traps,
    raiders: raiders.map(tuples.raiderTuple),
    arrows: arrows.map(tuples.arrowTuple),
    stuck: stuck.filter(({ leftS }) => leftS > STUCK_S - NEW_S).map(tuples.stuckTuple),
    loose: loose.filter(({ leftS }) => leftS > LOOSE_S - NEW_S).map(tuples.looseTuple),
    lanterns: lanterns.map(tuples.lanternTuple),
    whole: batteries.filter(({ isWhole }) => isWhole).map(({ id }) => id),
  };
}

/** Null when it is not a run. */
export function readRun(packet: unknown): SharedRun | null {
  const run = packet as RunPacket | undefined;
  if (!run || !Array.isArray(run.raiders) || !Array.isArray(run.archers)) return null;
  return {
    ...run,
    raiders: run.raiders.map(tuples.toRaider),
    arrows: run.arrows.map(tuples.toArrow),
    stuck: run.stuck.map(tuples.toStuck),
    loose: run.loose.map(tuples.toLoose),
    lanterns: run.lanterns.map(tuples.toLantern),
  };
}
