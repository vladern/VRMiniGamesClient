import { flyArrow, launchSpeed, tipAtLaunch } from './engine/arrow-flight';
import { bounceOff, tumble } from './engine/arrow-tumble';
import { GATE_MARK, muzzleAt } from './engine/cannon';
import { hitPost, hitSlope, hitSolid, hitSphere } from './engine/hit-tests';
import { raiderHit } from './engine/raider-hit';
import type { RaiderHit } from './engine/raider-hit.types';
import { march, newRaider } from './engine/raider-march';
import { BLOCK_FALLS_S, isBridgeOpen } from './engine/traps';
import { add, along, distance, dot, length, scale, sub, turned, unit } from './engine/vec';
import { waveQueue } from './engine/wave-queue';
import { SOLIDS } from './yard-solids.constants';
import { BLOCK, DECK, DECK_SLOPE, GATE, SLOPES, TARGETS, TARGET_R, YARD_Y } from './yard.constants';
import * as rules from './volt-bow.constants';
import type { Arrow, Battery, Raider, RaiderKind, Shot, TrapId, Vec3, VoltBowEvent, VoltBowState } from './volt-bow.types';

const LANES = [-0.7, 0.5, -0.1, 0.8, -0.4, 0.2, 0.6];
/** Whatever falls under this is gone. */
const UNDER_Y = -14;
/** Longest step of the simulation: a fast arrow moves less than an eye in it. */
const MAX_STEP_S = 1 / 60;

/** Rules of Volt Bow: raiders walk to the gate, arrows fly and fall, and what they hit. */
export class VoltBowEngine {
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
  loose({ pos, dir, pull, isCharged }: Shot): VoltBowEvent[] {
    if (pull < rules.MIN_PULL) return [];
    const { state } = this;
    const speed = launchSpeed(pull);
    const aim = unit(dir);
    const isVolley = state.volleys > 0;
    const shot = ++this.lastId;
    const turns = isVolley ? [0, -rules.VOLLEY_SPREAD, rules.VOLLEY_SPREAD] : [0];
    for (const turn of turns) {
      const way = unit({ x: aim.x * Math.cos(turn) - aim.z * Math.sin(turn), y: aim.y, z: aim.z * Math.cos(turn) + aim.x * Math.sin(turn) });
      state.arrows.push({ id: ++this.lastId, pos: tipAtLaunch(pos, way, pull), vel: scale(way, speed), dir: way, turn: { x: 0, y: 0, z: 0 }, isCharged, from: { ...pos }, ageS: 0, shot });
    }
    this.flying.set(shot, { left: turns.length, hasHit: false });
    if (isVolley) state.volleys -= 1;
    if (this.isFighting()) state.shots += 1;
    return [{ type: 'shot', at: { ...pos }, dir: aim, pull }];
  }

  /** Lights an arrow in the bowl. False while the plasma grows back. */
  takeCharge(): boolean {
    if (this.state.bowlS > 0) return false;
    this.state.bowlS = rules.BOWL_REST_S;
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
      status: 'ready', wave: 0, waves: rules.WAVES.length, score: 0, streak: 0, multiplier: 1, gate: rules.GATE_MAX,
      raiders: [], waiting: 0, arrows: [], stuck: [], loose: [], batteries, traps: { bridge: null, block: null }, lanterns: [], volleys: 0, bowlS: 0, breakS: 0, shots: 0, hits: 0, eyeHits: 0,
    };
  }

  private isFighting(): boolean {
    return this.state.status === 'wave' || this.state.status === 'break';
  }

  private advance(dt: number): void {
    const { state } = this;
    state.bowlS = Math.max(0, state.bowlS - dt);
    for (const stuck of state.stuck) stuck.leftS -= dt;
    state.stuck = state.stuck.filter(({ leftS }) => leftS > 0);
    for (const loose of state.loose) tumble(loose, dt);
    state.loose = state.loose.filter(({ leftS, pos }) => leftS > 0 && pos.y > UNDER_Y);
    if (state.status === 'break') {
      state.breakS -= dt;
      if (state.breakS <= 0) this.startWave();
    }
    if (state.status === 'wave') this.runWave(dt);
    this.moveArrows(dt);
    if (this.state.status === 'wave') this.checkWaveEnd();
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
    const spec = rules.WAVES[state.wave - 1];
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
    const spec = rules.WAVES[state.wave - 1];
    this.nextGroupS -= dt;
    if (this.queue.length > 0 && (this.nextGroupS <= 0 || state.raiders.length === 0)) {
      this.nextGroupS = spec.everyS;
      for (const kind of this.queue.splice(0, spec.group)) {
        const id = ++this.lastId;
        const place = state.waiting;
        state.raiders.push(newRaider(id, kind, spec.routes[place % spec.routes.length], LANES[place % LANES.length], 1 + ((place * 37) % 11) / 60 + state.wave * 0.02));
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
    if (state.gate <= 0) return this.end('gameover');
    this.runTraps(dt);
    this.flyLanterns(dt);
  }

  private setOff(id: TrapId): void {
    this.state.traps[id] = 0;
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
    for (const lantern of state.lanterns) {
      lantern.ageS += dt;
      lantern.pos.x += lantern.heading * rules.LANTERN_SPEED * dt;
      lantern.pos.y = 1.2 + Math.sin(lantern.ageS * 1.3) * 0.35;
    }
    state.lanterns = state.lanterns.filter(({ pos }) => Math.abs(pos.x) <= rules.LANTERN_REACH + 0.01);
  }

  private checkWaveEnd(): void {
    const { state } = this;
    if (this.queue.length > 0 || state.raiders.length > 0) return;
    if (state.wave >= state.waves) return this.end('victory');
    state.status = 'break';
    state.breakS = rules.BREAK_S;
    state.gate = Math.min(rules.GATE_MAX, state.gate + rules.GATE_REPAIR);
    this.events.push({ type: 'wave-clear' });
  }

  private end(status: 'gameover' | 'victory'): void {
    this.state.status = status;
    this.state.lanterns = [];
    this.state.volleys = 0;
    this.events.push({ type: status });
  }

  private moveArrows(dt: number): void {
    for (const arrow of [...this.state.arrows]) {
      const from = arrow.pos;
      arrow.ageS += dt;
      const to = flyArrow(arrow, dt);
      if (this.meet(arrow, from, to) || arrow.ageS > rules.ARROW_LIFE_S) this.land(arrow);
      else arrow.pos = to;
    }
  }

  /** What the arrow finds first on this step. True when its flight ends. */
  private meet(arrow: Arrow, from: Vec3, to: Vec3): boolean {
    let first = 2;
    let act = (_at: Vec3): void => undefined;
    const consider = (t: number | null, then: (at: Vec3) => void): void => {
      if (t === null || t >= first) return;
      first = t;
      act = then;
    };
    consider(hitSphere(from, to, rules.GONG, rules.GONG_R), (at) => {
      if (!this.isFighting()) this.ringGong(at);
      this.bounce(arrow, at, { x: 0, y: 0, z: 1 });
    });
    for (const solid of SOLIDS) {
      const hit = hitSolid(from, to, solid);
      consider(hit?.t ?? null, (at) => this.hitYard(arrow, at, hit!.normal));
    }
    for (const slope of isBridgeOpen(this.state.traps) ? SLOPES : [...SLOPES, DECK_SLOPE]) {
      const hit = hitSlope(from, to, slope);
      consider(hit?.t ?? null, (at) => this.hitYard(arrow, at, hit!.normal));
    }
    for (const id of ['bridge', 'block'] as const) {
      if (this.state.traps[id] !== null || this.state.status !== 'wave') continue;
      consider(hitSphere(from, to, TARGETS[id], TARGET_R), (at) => {
        this.countHit(arrow);
        this.stick(arrow, at, null);
        this.setOff(id);
      });
    }
    for (const raider of this.state.raiders) {
      const hit = raiderHit(from, to, raider);
      consider(hit?.t ?? null, (at) => this.hitRaider(arrow, raider, hit!, at));
    }
    for (const battery of this.state.batteries) {
      if (!battery.isWhole) continue;
      consider(hitPost(from, to, battery.pos, rules.BATTERY_R, rules.BATTERY_H), () => {
        this.countHit(arrow);
        this.burst(battery);
      });
    }
    for (const { id, pos } of this.state.lanterns) {
      consider(hitSphere(from, to, pos, rules.LANTERN_R + rules.ARROW_R), () => this.burstLantern(arrow, id, pos));
    }
    if (first > 1) return false;
    act(along(from, to, first));
    return true;
  }

  private hitRaider(arrow: Arrow, raider: Raider, { part, tank }: RaiderHit, at: Vec3): void {
    const dir = unit(arrow.vel);
    if (arrow.isCharged) return this.countHit(arrow), this.blast(at, rules.CHARGE_BLAST_R);
    if (part === 'shield') {
      this.state.loose.push(bounceOff(arrow, at, turned({ x: 0, y: 0, z: 1 }, raider.yaw)));
      this.events.push({ type: 'blocked', at, dir });
      return;
    }
    this.countHit(arrow);
    if (tank !== undefined) return this.breakTank(raider, tank, at, dir);
    this.hurt(raider, part === 'eye' ? rules.EYE_DAMAGE : 1, at, dir, part === 'eye', distance(arrow.from, at));
    if (raider.hp > 0) this.stick(arrow, at, raider);
  }

  /** Yellow blows up, blue freezes: the machine carries its own traps. */
  private breakTank(raider: Raider, tank: number, at: Vec3, dir: Vec3): void {
    raider.spent = [...raider.spent, tank];
    if (!rules.RAIDERS[raider.kind].tanks!.places[tank].isCold) return this.blast(at, rules.CHARGE_BLAST_R);
    raider.frozenS = rules.FROZEN_S;
    this.events.push({ type: 'frozen', at });
    this.hurt(raider, 1, at, dir, false);
  }

  private hurt(raider: Raider, damage: number, at: Vec3, dir: Vec3, isEyeHit: boolean, farM = 0): void {
    const { state } = this;
    raider.hp -= damage;
    raider.hurtS = 0;
    const about = { at, dir, raider: { id: raider.id, kind: raider.kind }, isEyeHit };
    if (isEyeHit) state.eyeHits += 1;
    // An arrow in the eye spoils the shot of a cannon.
    const { cannon } = rules.RAIDERS[raider.kind];
    if (isEyeHit && cannon) raider.blowS = cannon.chargeS;
    if (raider.hp > 0) return void this.events.push({ type: 'hurt', ...about });
    state.raiders = state.raiders.filter(({ id }) => id !== raider.id);
    state.stuck = state.stuck.filter((stuck) => stuck.raider !== raider.id);
    const far = Math.round(Math.max(0, farM - rules.FAR_FROM_M)) * rules.FAR_POINTS;
    const points = (rules.RAIDERS[raider.kind].points * (isEyeHit ? 2 : 1) + far) * state.multiplier;
    state.score += points;
    this.events.push({ type: 'raider-down', ...about, points });
  }

  private burst(battery: Battery): void {
    battery.isWhole = false;
    this.blast({ ...battery.pos, y: battery.pos.y + rules.BATTERY_H / 2 }, rules.BATTERY_BLAST_R);
  }

  /** Hurts everyone around, shield or not, and sets off the batteries it reaches. */
  private blast(at: Vec3, r: number): void {
    this.events.push({ type: 'blast', at, points: r });
    for (const raider of [...this.state.raiders]) {
      const middle = { ...raider.pos, y: raider.pos.y + rules.RAIDERS[raider.kind].ball.y };
      if (distance(at, middle) <= r) this.hurt(raider, rules.BLAST_DAMAGE, middle, unit(sub(middle, at)), false);
    }
    for (const battery of this.state.batteries) {
      if (battery.isWhole && distance(at, battery.pos) <= r) this.burst(battery);
    }
  }

  private burstLantern(arrow: Arrow, id: number, pos: Vec3): void {
    const { state } = this;
    this.countHit(arrow);
    state.lanterns = state.lanterns.filter((lantern) => lantern.id !== id);
    state.volleys += rules.VOLLEYS_PER_LANTERN;
    const points = rules.LANTERN_POINTS * state.multiplier;
    state.score += points;
    this.events.push({ type: 'lantern-down', at: { ...pos }, points });
  }

  /** The yard itself: it sticks when it comes in straight and fast, or glances off. */
  private hitYard(arrow: Arrow, at: Vec3, normal: Vec3): void {
    if (arrow.isCharged) return this.blast(at, rules.CHARGE_BLAST_R);
    const isStraight = -dot(unit(arrow.vel), normal) > rules.STICK_COS;
    if (!isStraight || length(arrow.vel) < rules.STICK_SPEED) return this.bounce(arrow, at, normal);
    this.stick(arrow, at, null);
    this.events.push({ type: 'ground', at, dir: unit(arrow.vel) });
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
  private countHit({ shot }: Arrow): void {
    const flying = this.flying.get(shot);
    if (!flying || flying.hasHit || !this.isFighting()) return;
    flying.hasHit = true;
    this.state.hits += 1;
    this.setStreak(this.state.streak + 1);
  }

  private land(arrow: Arrow): void {
    const { state } = this;
    state.arrows = state.arrows.filter(({ id }) => id !== arrow.id);
    const flying = this.flying.get(arrow.shot);
    if (!flying) return;
    flying.left -= 1;
    if (flying.left > 0) return;
    this.flying.delete(arrow.shot);
    if (flying.hasHit || state.streak === 0 || !this.isFighting()) return;
    if (state.multiplier > 1) this.events.push({ type: 'streak-lost' });
    this.setStreak(0);
  }

  private setStreak(streak: number): void {
    this.state.streak = streak;
    this.state.multiplier = Math.min(rules.MAX_MULTIPLIER, 1 + Math.floor(streak / rules.STREAK_STEP));
  }
}
