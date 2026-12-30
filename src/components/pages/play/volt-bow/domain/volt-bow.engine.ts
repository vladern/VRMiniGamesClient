import { newArcher, setStreak } from './engine/archer';
import { flyArrow } from './engine/arrow-flight';
import { arrowTarget } from './engine/arrow-target';
import type { ArrowHit } from './engine/arrow-target.types';
import { bounceOff, comeLoose, tumble } from './engine/arrow-tumble';
import { GATE_MARK, muzzleAt } from './engine/cannon';
import { driftLantern } from './engine/lantern-flight';
import { launch } from './engine/launch';
import type { RaiderHit } from './engine/raider-hit.types';
import { isInside, march, newRaider } from './engine/raider-march';
import { BLOCK_FALLS_S, isBridgeOpen, isOnTrap } from './engine/traps';
import { add, distance, dot, length, scale, sub, turned, unit } from './engine/vec';
import { waveQueue } from './engine/wave-queue';
import { mostRaiders, rushOf, waveSpec } from './engine/wave-spec';
import { BLOCK, DECK, GATE, TARGETS, YARD_Y } from './yard.constants';
import * as rules from './volt-bow.constants';
import type { Archer, Arrow, Battery, Lantern, Raider, RaiderKind, Shot, StuckArrow, TrapId, Vec3, VoltBowEvent, VoltBowState } from './volt-bow.types';

const LANES = [-0.7, 0.5, -0.1, 0.8, -0.4, 0.2, 0.6];
/** Longest step of the simulation: a fast arrow moves less than an eye in it. */
const MAX_STEP_S = 1 / 60;

/** Rules of Volt Bow: raiders walk to the gate, arrows fly and fall, and what they hit. */
export class VoltBowEngine {
  /** How many defend the gate, 1 or 2. More machines come for two, from the next wave on. */
  crew = 1;
  private state = this.fresh();
  private queue: RaiderKind[] = [];
  private nextGroupS = 0;
  private lanternsLeft = 0;
  private nextLanternS = 0;
  private lastId = 0;
  /** Shots with arrows still in the air: how many, and if one has hit. */
  private readonly flying = new Map<number, { left: number; hasHit: boolean }>();
  private events: VoltBowEvent[] = [];

  getState(): VoltBowState {
    return this.state;
  }

  /** An arrow leaves the string. A weak pull keeps it there: no arrow and no events. */
  loose(shot: Shot): VoltBowEvent[] {
    const { pos, dir, pull, archer: who = 0, lateS = 0 } = shot;
    if (pull < rules.MIN_PULL) return [];
    const archer = this.archer(who);
    const isVolley = archer.volleys > 0;
    const id = ++this.lastId;
    const arrows = launch(shot, isVolley, id, () => ++this.lastId);
    this.state.arrows.push(...arrows);
    this.flying.set(id, { left: arrows.length, hasHit: false });
    if (isVolley) archer.volleys -= 1;
    if (this.isFighting()) archer.shots += 1;
    this.events = [{ type: 'shot', at: { ...pos }, dir: unit(dir), pull, archer: who }];
    for (let left = lateS; left > 1e-6; left -= MAX_STEP_S) this.moveArrows(Math.min(left, MAX_STEP_S), arrows);
    return this.events;
  }

  /** Lights an arrow in the bowl. False while the plasma grows back. */
  takeCharge(who = 0): boolean {
    const archer = this.archer(who);
    if (archer.bowlS > 0) return false;
    archer.bowlS = rules.BOWL_REST_S;
    return true;
  }

  step(dt: number): VoltBowEvent[] {
    this.events = [];
    for (let left = dt; left > 1e-6; left -= MAX_STEP_S) this.advance(Math.min(left, MAX_STEP_S));
    return this.events;
  }

  private fresh(): VoltBowState {
    const batteries = rules.BATTERIES.map((pos, id) => ({ id, pos, isWhole: true }));
    return {
      status: 'ready', wave: 0, score: 0, archers: Array.from({ length: this.crew }, newArcher), gate: rules.GATE_MAX,
      raiders: [], waiting: 0, arrows: [], stuck: [], loose: [], batteries, traps: { bridge: null, block: null }, lanterns: [], breakS: 0, fallenS: 0,
    };
  }

  /** The second one comes in at any moment. */
  private archer(who: number): Archer {
    const { archers } = this.state;
    while (archers.length <= who) archers.push(newArcher());
    return archers[who];
  }

  private isFighting(): boolean {
    return this.state.status === 'wave' || this.state.status === 'break';
  }

  private advance(dt: number): void {
    const { state } = this;
    for (const archer of state.archers) archer.bowlS = Math.max(0, archer.bowlS - dt);
    for (const stuck of state.stuck) stuck.leftS -= dt;
    state.stuck = state.stuck.filter(({ leftS }) => leftS > 0);
    for (const loose of state.loose) tumble(loose, dt);
    state.loose = state.loose.filter(({ leftS, pos }) => leftS > 0 && pos.y > rules.OUT_OF_SIGHT_Y);
    if (state.status === 'break') {
      state.breakS -= dt;
      if (state.breakS <= 0) this.startWave();
    }
    if (state.status === 'wave') this.runWave(dt);
    else if (state.status === 'gameover') this.storm(dt);
    this.moveArrows(dt, state.arrows);
    if (this.state.status === 'wave') this.checkWaveEnd();
  }

  /** Starts a run without shooting the gong, also over the one that is on. */
  begin(): VoltBowEvent[] {
    this.events = [];
    this.ringGong(rules.GONG);
    return this.events;
  }

  private ringGong(at: Vec3): void {
    const { arrows, stuck, loose } = this.state;
    this.state = { ...this.fresh(), arrows, stuck, loose };
    this.events.push({ type: 'gong', at });
    this.startWave();
  }

  private startWave(): void {
    const { state } = this;
    state.wave += 1;
    state.status = 'wave';
    state.breakS = 0;
    const spec = waveSpec(state.wave, this.crew);
    this.queue = waveQueue(spec);
    state.waiting = this.queue.length;
    this.nextGroupS = 0.5;
    this.lanternsLeft = spec.lanterns;
    this.nextLanternS = 7;
    for (const battery of state.batteries) battery.isWhole = true;
    state.traps = { bridge: null, block: null };
    this.events.push({ type: 'wave' });
  }

  private runWave(dt: number): void {
    const { state } = this;
    const spec = waveSpec(state.wave, this.crew);
    this.nextGroupS -= dt;
    if (this.queue.length > 0 && state.raiders.length <= mostRaiders(this.crew) - spec.group && (this.nextGroupS <= 0 || state.raiders.length === 0)) {
      this.nextGroupS = spec.everyS;
      for (const kind of this.queue.splice(0, spec.group)) {
        const id = ++this.lastId;
        const place = state.waiting;
        state.raiders.push(newRaider(id, kind, spec.routes[place % spec.routes.length], LANES[place % LANES.length], rushOf(state.wave) + ((place * 37) % 11) / 60));
        state.waiting -= 1;
      }
    }
    const idle = state.raiders.filter(({ isAttacking }) => !isAttacking);
    const blows = march(state.raiders, dt, isBridgeOpen(state.traps));
    for (const raider of [...idle.filter(({ isAttacking }) => isAttacking), ...blows]) {
      if (rules.RAIDERS[raider.kind].cannon) this.events.push({ type: 'cannon-charge', at: muzzleAt(raider) });
    }
    for (const raider of blows) {
      const { kind, pos } = raider;
      state.gate = Math.max(0, state.gate - rules.RAIDERS[kind].damage);
      const { ball, blowY = ball.y, cannon } = rules.RAIDERS[kind];
      if (cannon) {
        this.events.push({ type: 'cannon', at: muzzleAt(raider) }, { type: 'gate-hit', at: GATE_MARK });
        continue;
      }
      this.events.push({ type: 'gate-hit', at: { x: GATE.x, y: pos.y + blowY, z: pos.z } });
    }
    if (state.gate <= 0) return this.end();
    this.runTraps(dt);
    this.flyLanterns(dt);
  }

  /** The gate has fallen: whoever is left runs in. */
  private storm(dt: number): void {
    const { state } = this;
    state.fallenS += dt;
    if (state.fallenS < rules.DOORS_BREAK_S) return;
    march(state.raiders, dt, isBridgeOpen(state.traps), true);
    state.raiders = state.raiders.filter((raider) => !isInside(raider));
  }

  private setOff(id: TrapId): void {
    this.state.traps[id] = 0;
    this.shakeOff(({ raider, pos }) => raider === null && isOnTrap(id, pos));
    this.events.push({ type: id === 'bridge' ? 'bridge-open' : 'block-drop', at: { ...TARGETS[id] } });
  }

  private runTraps(dt: number): void {
    const { raiders, traps } = this.state;
    const before = traps.block;
    for (const id of ['bridge', 'block'] as const) if (traps[id] !== null) traps[id] += dt;
    if (isBridgeOpen(traps)) {
      for (const raider of raiders.filter(({ route, pos }) => route === 'bridge' && pos.z > DECK.from && pos.z < DECK.to)) this.crush(raider, raider.pos);
    }
    if (before === null || before >= BLOCK_FALLS_S || traps.block! < BLOCK_FALLS_S) return;
    const at = { x: BLOCK.x, y: YARD_Y, z: BLOCK.z };
    this.events.push({ type: 'block-land', at });
    for (const raider of raiders.filter(({ pos }) => distance(pos, at) < BLOCK.crushR)) this.crush(raider, at);
  }

  private crush(raider: Raider, from: Vec3): void {
    this.hurt(raider, raider.hp, raider.pos, unit({ ...sub(raider.pos, from), y: -1 }), false);
  }

  private flyLanterns(dt: number): void {
    const { state } = this;
    this.nextLanternS -= dt;
    if (this.lanternsLeft > 0 && this.nextLanternS <= 0) {
      this.lanternsLeft -= 1;
      this.nextLanternS = 14;
      const heading = this.lanternsLeft % 2 ? -1 : 1;
      state.lanterns.push({ id: ++this.lastId, heading, ageS: 0, pos: { x: -heading * rules.LANTERN_REACH, y: 1.2, z: -14 } });
    }
    for (const lantern of state.lanterns) driftLantern(lantern, dt);
    state.lanterns = state.lanterns.filter(({ pos }) => Math.abs(pos.x) <= rules.LANTERN_REACH + 0.01);
  }

  private checkWaveEnd(): void {
    const { state } = this;
    if (this.queue.length > 0 || state.raiders.length > 0) return;
    state.status = 'break';
    state.breakS = rules.BREAK_S;
    state.gate = Math.min(rules.GATE_MAX, state.gate + rules.GATE_REPAIR);
    this.events.push({ type: 'wave-clear' });
  }

  private end(): void {
    this.state.status = 'gameover';
    this.state.lanterns = [];
    for (const archer of this.state.archers) archer.volleys = 0;
    this.events.push({ type: 'gameover', at: GATE_MARK });
  }

  private moveArrows(dt: number, arrows: readonly Arrow[]): void {
    for (const arrow of arrows.filter((each) => this.state.arrows.includes(each))) {
      const from = arrow.pos;
      arrow.ageS += dt;
      const to = flyArrow(arrow, dt);
      const hit = arrowTarget(from, to, this.state);
      if (hit) this.strike(arrow, hit);
      if (hit || to.y < rules.OUT_OF_SIGHT_Y) this.land(arrow);
      else arrow.pos = to;
    }
  }

  private strike(arrow: Arrow, { at, target }: ArrowHit): void {
    const { state } = this;
    switch (target.what) {
      case 'gong':
        if (state.status === 'ready' || state.fallenS > rules.FALL_S) this.ringGong(at);
        return this.bounce(arrow, at, { x: 0, y: 0, z: 1 });
      case 'yard':
        return this.hitYard(arrow, at, target.normal);
      case 'trap':
        this.countHit(arrow);
        this.stick(arrow, at, null);
        return this.setOff(target.id);
      case 'raider':
        return this.hitRaider(arrow, target.raider, target.hit, at);
      case 'battery':
        this.countHit(arrow);
        this.drop(arrow, at);
        return this.burst(target.battery, arrow.archer);
      case 'lantern':
        this.drop(arrow, at);
        return this.burstLantern(arrow, target.lantern);
    }
  }

  private hitRaider(arrow: Arrow, raider: Raider, { part, tank }: RaiderHit, at: Vec3): void {
    const dir = unit(arrow.vel);
    if (arrow.isCharged) return this.countHit(arrow), this.blast(at, rules.CHARGE_BLAST_R, arrow.archer);
    if (part === 'shield') {
      this.state.loose.push(bounceOff(arrow, at, turned({ x: 0, y: 0, z: 1 }, raider.yaw)));
      this.events.push({ type: 'blocked', at, dir });
      return;
    }
    this.countHit(arrow);
    if (tank !== undefined) return this.drop(arrow, at), this.breakTank(raider, tank, at, dir, arrow.archer);
    this.hurt(raider, part === 'eye' ? rules.EYE_DAMAGE : 1, at, dir, part === 'eye', arrow.archer, distance(arrow.from, at));
    if (raider.hp > 0) this.stick(arrow, at, raider);
    else this.drop(arrow, at);
  }

  /** Yellow blows up, blue freezes: the machine carries its own traps. */
  private breakTank(raider: Raider, tank: number, at: Vec3, dir: Vec3, who: number): void {
    raider.spent = [...raider.spent, tank];
    if (!rules.RAIDERS[raider.kind].tanks!.places[tank].isCold) return this.blast(at, rules.CHARGE_BLAST_R, who);
    raider.frozenS = rules.FROZEN_S;
    this.events.push({ type: 'frozen', at });
    this.hurt(raider, 1, at, dir, false, who);
  }

  private hurt(raider: Raider, damage: number, at: Vec3, dir: Vec3, isEyeHit: boolean, who = 0, farM = 0): void {
    const { state } = this;
    raider.hp -= damage;
    raider.hurtS = 0;
    const about = { at, dir, raider: { id: raider.id, kind: raider.kind }, isEyeHit };
    // An arrow in the eye spoils the shot of a cannon.
    const { cannon } = rules.RAIDERS[raider.kind];
    if (isEyeHit && cannon) raider.blowS = cannon.chargeS;
    if (raider.hp > 0) return void this.events.push({ type: 'hurt', ...about });
    state.raiders = state.raiders.filter(({ id }) => id !== raider.id);
    this.shakeOff((stuck) => stuck.raider === raider.id, raider.pos);
    const far = Math.round(Math.max(0, farM - rules.FAR_FROM_M)) * rules.FAR_POINTS;
    // The score is closed when the gate falls.
    const points = this.isFighting() ? (rules.RAIDERS[raider.kind].points * (isEyeHit ? 2 : 1) + far) * this.archer(who).multiplier : 0;
    state.score += points;
    this.events.push({ type: 'raider-down', ...about, points });
  }

  private burst(battery: Battery, who: number): void {
    battery.isWhole = false;
    this.blast({ ...battery.pos, y: battery.pos.y + rules.BATTERY_H / 2 }, rules.BATTERY_BLAST_R, who);
  }

  /** Hurts everyone around, shield or not, and sets off the batteries it reaches. */
  private blast(at: Vec3, r: number, who: number): void {
    this.events.push({ type: 'blast', at, points: r });
    for (const raider of [...this.state.raiders]) {
      const middle = { ...raider.pos, y: raider.pos.y + rules.RAIDERS[raider.kind].ball.y };
      if (distance(at, middle) <= r) this.hurt(raider, rules.BLAST_DAMAGE, middle, unit(sub(middle, at)), false, who);
    }
    for (const battery of this.state.batteries) {
      if (battery.isWhole && distance(at, battery.pos) <= r) this.burst(battery, who);
    }
  }

  private burstLantern(arrow: Arrow, { id, pos }: Lantern): void {
    const { state } = this;
    const archer = this.archer(arrow.archer);
    this.countHit(arrow);
    state.lanterns = state.lanterns.filter((lantern) => lantern.id !== id);
    archer.volleys += rules.VOLLEYS_PER_LANTERN;
    const points = rules.LANTERN_POINTS * archer.multiplier;
    state.score += points;
    this.events.push({ type: 'lantern-down', at: { ...pos }, points });
  }

  /** The yard itself: it sticks when it comes in straight and fast, or glances off. */
  private hitYard(arrow: Arrow, at: Vec3, normal: Vec3): void {
    if (arrow.isCharged) return this.blast(at, rules.CHARGE_BLAST_R, arrow.archer);
    const isStraight = -dot(unit(arrow.vel), normal) > rules.STICK_COS;
    if (!isStraight || length(arrow.vel) < rules.STICK_SPEED) return this.bounce(arrow, at, normal);
    this.stick(arrow, at, null);
    this.events.push({ type: 'ground', at, dir: unit(arrow.vel) });
  }

  /** What it hit is gone: the arrow falls. */
  private drop(arrow: Arrow, at: Vec3): void {
    if (!arrow.isCharged) this.state.loose.push(bounceOff(arrow, at, scale(unit(arrow.vel), -1)));
  }

  /** What these arrows were stuck in moves or is gone: they fall. `from` is what their places are counted from. */
  private shakeOff(isGone: (stuck: StuckArrow) => boolean, from: Vec3 = { x: 0, y: 0, z: 0 }): void {
    const { state } = this;
    state.loose.push(...state.stuck.filter(isGone).map((stuck) => comeLoose(stuck, add(stuck.pos, from))));
    state.stuck = state.stuck.filter((stuck) => !isGone(stuck));
  }

  private bounce(arrow: Arrow, at: Vec3, normal: Vec3): void {
    this.state.loose.push(bounceOff(arrow, at, normal));
    this.events.push({ type: 'ricochet', at, dir: unit(arrow.vel) });
  }

  private stick({ id, vel, dir }: Arrow, at: Vec3, raider: Raider | null): void {
    const deep = rules.BITE_M + 0.1 * Math.min(1, length(vel) / 10) + ((id * 7) % 6) / 120;
    const tip = add(at, scale(dir, deep));
    this.state.stuck.push({ id, pos: raider ? sub(tip, raider.pos) : tip, dir, leftS: rules.STUCK_S, raider: raider?.id ?? null });
  }

  /** The first arrow of a shot that hits makes the streak grow. */
  private countHit({ shot, archer: who }: Arrow): void {
    const flying = this.flying.get(shot);
    if (!flying || flying.hasHit || !this.isFighting()) return;
    flying.hasHit = true;
    const archer = this.archer(who);
    archer.hits += 1;
    setStreak(archer, archer.streak + 1);
  }

  private land(arrow: Arrow): void {
    const { state } = this;
    state.arrows = state.arrows.filter(({ id }) => id !== arrow.id);
    const flying = this.flying.get(arrow.shot);
    if (!flying) return;
    flying.left -= 1;
    if (flying.left > 0) return;
    this.flying.delete(arrow.shot);
    const archer = this.archer(arrow.archer);
    if (flying.hasHit || archer.streak === 0 || !this.isFighting()) return;
    if (archer.multiplier > 1) this.events.push({ type: 'streak-lost', archer: arrow.archer });
    setStreak(archer, 0);
  }
}
