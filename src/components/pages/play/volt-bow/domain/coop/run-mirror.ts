import { flyArrow } from '../engine/arrow-flight';
import { arrowTarget } from '../engine/arrow-target';
import { tumble } from '../engine/arrow-tumble';
import { driftLantern } from '../engine/lantern-flight';
import { launch } from '../engine/launch';
import { march } from '../engine/raider-march';
import { routePoint } from '../engine/route';
import { isBridgeOpen } from '../engine/traps';
import { unit } from '../engine/vec';
import { BOWL_REST_S, DOORS_BREAK_S, MIN_PULL, OUT_OF_SIGHT_Y } from '../volt-bow.constants';
import type { Raider, Shot, VoltBowEvent, VoltBowState } from '../volt-bow.types';
import type { SharedRun } from './coop.types';

/** The guest is always the second archer. */
const ME = 1;
/** A raider this far from where it should be jumps there; otherwise it gets there little by little. */
const JUMP_M = 1.5;
const KEEP = 0.8;
const MAX_STEP_S = 1 / 60;

/**
 * The run of the host, as the guest sees it. Between two packets everything goes on moving with the same rules,
 * and the guest's own arrows fly at once: what they hit is for the host to say.
 */
export class RunMirror {
  private lastId = 0;
  /** Arrows that have already met something here. */
  private readonly spent = new Set<number>();

  constructor(private readonly state: VoltBowState) {
    while (state.archers.length <= ME) state.archers.push({ ...state.archers[0] });
  }

  getState(): VoltBowState {
    return this.state;
  }

  /** `lagS` is how old the news are. */
  receive({ whole, raiders, arrows, stuck, loose, archers, ...rest }: SharedRun, lagS: number): void {
    const { state } = this;
    const { bowlS } = state.archers[ME];
    Object.assign(state, rest);
    state.archers = archers.length > ME ? archers : [...archers, state.archers[ME]];
    state.archers[ME].bowlS = bowlS;
    march(raiders, lagS, isBridgeOpen(state.traps), state.fallenS > DOORS_BREAK_S);
    state.raiders = raiders.map((raider) => this.ease(raider));
    state.batteries.forEach((battery) => (battery.isWhole = whole.includes(battery.id)));
    const known = new Map(state.arrows.map((arrow) => [arrow.id, arrow]));
    const theirs = arrows.filter(({ id, archer }) => archer !== ME && !this.spent.has(id)).map((arrow) => known.get(arrow.id) ?? arrow);
    state.arrows = [...state.arrows.filter(({ archer }) => archer === ME), ...theirs];
    state.stuck = [...state.stuck, ...newOnes(stuck, state.stuck)].filter(({ raider }) => raider === null || raiders.some(({ id }) => id === raider));
    state.loose = [...state.loose, ...newOnes(loose, state.loose)];
  }

  step(dt: number): void {
    for (let left = dt; left > 1e-6; left -= MAX_STEP_S) this.advance(Math.min(left, MAX_STEP_S));
  }

  loose(shot: Shot): VoltBowEvent[] {
    if (shot.pull < MIN_PULL) return [];
    const me = this.state.archers[ME];
    // Own numbers, under zero, so that they are never the ones of the host.
    this.state.arrows.push(...launch({ ...shot, archer: ME }, me.volleys > 0, --this.lastId, () => --this.lastId));
    me.volleys = Math.max(0, me.volleys - 1);
    return [{ type: 'shot', at: { ...shot.pos }, dir: unit(shot.dir), pull: shot.pull, archer: ME }];
  }

  takeCharge(): boolean {
    const me = this.state.archers[ME];
    if (me.bowlS > 0) return false;
    me.bowlS = BOWL_REST_S;
    return true;
  }

  private advance(dt: number): void {
    const { state } = this;
    for (const archer of state.archers) archer.bowlS = Math.max(0, archer.bowlS - dt);
    for (const stuck of state.stuck) stuck.leftS -= dt;
    state.stuck = state.stuck.filter(({ leftS }) => leftS > 0);
    for (const loose of state.loose) tumble(loose, dt);
    state.loose = state.loose.filter(({ leftS, pos }) => leftS > 0 && pos.y > OUT_OF_SIGHT_Y);
    if (state.status === 'break') state.breakS = Math.max(0, state.breakS - dt);
    if (state.status === 'gameover') {
      state.fallenS += dt;
      if (state.fallenS > DOORS_BREAK_S) march(state.raiders, dt, isBridgeOpen(state.traps), true);
    }
    if (state.status === 'wave') {
      march(state.raiders, dt, isBridgeOpen(state.traps));
      for (const lantern of state.lanterns) driftLantern(lantern, dt);
      for (const id of ['bridge', 'block'] as const) if (state.traps[id] !== null) state.traps[id] += dt;
    }
    state.arrows = state.arrows.filter((arrow) => {
      const from = arrow.pos;
      arrow.ageS += dt;
      const to = flyArrow(arrow, dt);
      const isOver = to.y < OUT_OF_SIGHT_Y || arrowTarget(from, to, state) !== null;
      arrow.pos = to;
      if (isOver) this.spent.add(arrow.id);
      return !isOver;
    });
  }

  private ease(raider: Raider): Raider {
    const shown = this.state.raiders.find(({ id }) => id === raider.id);
    const off = shown ? shown.at - raider.at : 0;
    if (!shown || off === 0 || Math.abs(off) > JUMP_M) return raider;
    const at = raider.at + off * KEEP;
    // The feet follow what is seen, so they don't slide.
    return { ...raider, at, walked: shown.walked + at - shown.at, ...routePoint(raider.route, at, raider.lane) };
  }
}

const newOnes = <T extends { id: number }>(sent: readonly T[], known: readonly T[]): T[] => sent.filter(({ id }) => !known.some((one) => one.id === id));
