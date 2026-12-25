import { describe, expect, it } from 'vitest';
import { flightPoint, launchSpeed, tipAtLaunch } from './engine/arrow-flight';
import { metersLeft } from './engine/raider-march';
import { eyeAt } from './engine/raider-eye';
import { BLOCK_FALLS_S } from './engine/traps';
import { distance, sub, unit } from './engine/vec';
import * as rules from './volt-bow.constants';
import { VoltBowEngine } from './volt-bow.engine';
import { BLOCK, DECK, TARGETS, YARD_Y } from './yard.constants';
import type { Raider, Vec3, VoltBowEvent } from './volt-bow.types';

const EYE: Vec3 = { x: 0, y: 1.5, z: -0.3 };
const TICK = 1 / 72;

/** Direction of a full draw that drops the arrow on a point. */
function aimAt(target: Vec3): Vec3 {
  const speed = launchSpeed(1);
  let dir = unit(sub(target, EYE));
  for (let i = 0; i < 12; i++) {
    const tip = tipAtLaunch(EYE, dir, 1);
    let t = distance(target, tip) / speed;
    for (let j = 0; j < 4; j++) t *= distance(target, tip) / distance(flightPoint(tip, dir, speed, t), tip);
    const miss = target.y - flightPoint(tip, dir, speed, t).y;
    dir = unit({ ...dir, y: dir.y + miss / (speed * t) });
  }
  return dir;
}

function run(engine: VoltBowEngine, seconds: number, eachTick?: () => void): VoltBowEvent[] {
  const events: VoltBowEvent[] = [];
  for (let t = 0; t < seconds; t += TICK) {
    events.push(...engine.step(TICK));
    eachTick?.();
  }
  return events;
}

function shoot(engine: VoltBowEngine, target: Vec3, isCharged = false): VoltBowEvent[] {
  engine.loose({ pos: EYE, dir: aimAt(target), pull: 1, isCharged });
  return run(engine, 1.4);
}

function started(): VoltBowEngine {
  const engine = new VoltBowEngine();
  shoot(engine, rules.GONG);
  return engine;
}

/** Puts one raider alone and still at a distance. */
function facing(engine: VoltBowEngine, kind: Raider['kind'], z = -12, x = 0): Raider {
  const raider: Raider = {
    id: 9000 + Math.abs(z * 10 + x), kind, pos: { x, y: YARD_Y, z }, hp: rules.RAIDERS[kind].hp, route: 'bridge', at: 0, yaw: 0,
    speed: 0, lane: x, slot: null, walked: 0, isAttacking: false, blowS: 1, hurtS: 9, frozenS: 0, spent: [],
  };
  engine.getState().raiders = [...engine.getState().raiders.filter(({ id }) => id >= 9000), raider];
  return raider;
}

/** Its side, out of the way of the eye. */
const bodyOf = ({ pos, kind }: Raider): Vec3 => ({ ...pos, x: pos.x + rules.RAIDERS[kind].ball.r * 0.9, y: pos.y + rules.RAIDERS[kind].ball.y });
const shieldOf = ({ pos }: Raider): Vec3 => ({ ...pos, y: pos.y + 0.8 });

describe('VoltBowEngine', () => {
  it('waits for an arrow in the gong, so the first shot is the lesson', () => {
    const engine = new VoltBowEngine();
    run(engine, 5);
    expect(engine.getState()).toMatchObject({ status: 'ready', raiders: [] });
    const events = shoot(engine, rules.GONG).map(({ type }) => type);
    expect(events).toContain('gong');
    expect(engine.getState()).toMatchObject({ status: 'wave', wave: 1, archers: [{ shots: 0 }] });
  });

  it('keeps the arrow on the string after a weak pull', () => {
    const engine = new VoltBowEngine();
    expect(engine.loose({ pos: EYE, dir: { x: 0, y: 0, z: -1 }, pull: 0.05, isCharged: false })).toEqual([]);
    expect(engine.getState().arrows).toHaveLength(0);
  });

  it('makes arrows fall, and fly further with a longer draw', () => {
    const range = (pull: number): number => {
      const engine = new VoltBowEngine();
      engine.loose({ pos: EYE, dir: { x: 0, y: 0, z: -1 }, pull, isCharged: false });
      run(engine, 2);
      return -engine.getState().stuck[0].pos.z;
    };
    expect(range(0.8)).toBeGreaterThan(range(0.4));
  });

  it('keeps every arrow in the air until it hits something or falls behind the edges of the map', () => {
    for (const dir of [unit({ x: 0, y: 6, z: -1 }), unit({ x: 0.4, y: 1, z: -1 }), unit({ x: -1, y: 0.6, z: -0.3 })]) {
      const engine = new VoltBowEngine();
      engine.loose({ pos: EYE, dir, pull: 1, isCharged: false });
      let last = EYE;
      for (let t = 0; t < 15 && engine.getState().arrows.length > 0; t += TICK) {
        last = engine.getState().arrows[0].pos;
        engine.step(TICK);
      }
      const { arrows, stuck, loose } = engine.getState();
      expect(arrows).toHaveLength(0);
      expect(stuck.length + loose.length === 1 || last.y < rules.OUT_OF_SIGHT_Y + 1).toBe(true);
    }
  });

  it('drops the arrow that kills, and the ones that were stuck in the raider', () => {
    const engine = started();
    const brute = facing(engine, 'brute');
    brute.hp = 3;
    shoot(engine, eyeAt(brute));
    expect(engine.getState().stuck.filter(({ raider }) => raider === brute.id)).toHaveLength(1);
    const before = engine.getState().loose.length;
    shoot(engine, eyeAt(brute));
    expect(engine.getState().loose.length - before).toBe(2);
  });

  it('kills with one arrow and pays double for the eye and more from afar', () => {
    const points = (part: (raider: Raider) => Vec3, z: number, x = 0): number => {
      const engine = started();
      const events = shoot(engine, part(facing(engine, 'grunt', z, x)));
      return events.find(({ type }) => type === 'raider-down')?.points ?? 0;
    };
    expect(points(bodyOf, -9)).toBe(100);
    expect(points(eyeAt, -9)).toBe(200);
    expect(points(eyeAt, -17, 5)).toBeGreaterThan(200);
  });

  it('stops arrows with the shield; the eye and a charged arrow get past it', () => {
    const engine = started();
    const guard = facing(engine, 'guard');
    expect(shoot(engine, shieldOf(guard)).map(({ type }) => type)).toContain('blocked');
    expect(engine.getState().raiders).toContain(guard);
    expect(engine.getState().loose.length).toBeGreaterThan(0);
    shoot(engine, shieldOf(guard), true);
    expect(engine.getState().raiders).not.toContain(guard);
  });

  it('needs three arrows in the eye of a brute', () => {
    const engine = started();
    const brute = facing(engine, 'brute');
    shoot(engine, eyeAt(brute));
    shoot(engine, eyeAt(brute));
    expect(engine.getState().raiders).toContain(brute);
    shoot(engine, eyeAt(brute));
    expect(engine.getState().raiders).not.toContain(brute);
  });

  it('breaks the canisters of a brute: yellow hurts everyone around, blue freezes it', () => {
    const engine = started();
    const brute = facing(engine, 'brute');
    const friend = facing(engine, 'grunt', -13, 1.2);
    const { y, out, places } = rules.RAIDERS.brute.tanks!;
    const [yellow, , blue] = places.map(({ turn }) => ({ x: Math.sin(turn) * out * 1.1, y: YARD_Y + y, z: -12 + Math.cos(turn) * out * 1.1 }));
    expect(shoot(engine, blue).map(({ type }) => type)).toContain('frozen');
    expect(brute.frozenS).toBeGreaterThan(0);
    expect(shoot(engine, yellow).map(({ type }) => type)).toContain('blast');
    expect(engine.getState().raiders).not.toContain(friend);
    expect(brute).toMatchObject({ hp: rules.RAIDERS.brute.hp - 1 - rules.BLAST_DAMAGE, spent: [2, 0] });
  });

  it('spoils the shot of a cannon with an arrow in its eye', () => {
    const engine = started();
    const brute = facing(engine, 'brute');
    Object.assign(brute, { isAttacking: true, blowS: 2 });
    shoot(engine, eyeAt(brute));
    expect(brute.blowS).toBeGreaterThan(2);
  });

  it('blows up a battery with everyone around it', () => {
    const engine = started();
    const [battery] = rules.BATTERIES;
    facing(engine, 'guard', battery.z - 1.2, battery.x + 0.9);
    facing(engine, 'grunt', battery.z + 1, battery.x + 1.3);
    const events = shoot(engine, { ...battery, y: battery.y + 0.45 });
    expect(events.filter(({ type }) => type === 'raider-down')).toHaveLength(2);
    expect(engine.getState().batteries[0].isWhole).toBe(false);
  });

  it('opens the bridge under the raiders on it, once for each wave', () => {
    const engine = started();
    const onDeck = facing(engine, 'brute', (DECK.from + DECK.to) / 2, DECK.x);
    const outside = facing(engine, 'grunt', -14, 3);
    const events = shoot(engine, TARGETS.bridge).map(({ type }) => type);
    expect(events).toContain('bridge-open');
    expect(engine.getState().raiders).not.toContain(onDeck);
    expect(engine.getState().raiders).toContain(outside);
    expect(shoot(engine, TARGETS.bridge).map(({ type }) => type)).not.toContain('bridge-open');
  });

  it('drops the block on who is under it when it lands', () => {
    const engine = started();
    const under = facing(engine, 'guard', BLOCK.z, BLOCK.x);
    engine.loose({ pos: EYE, dir: aimAt(TARGETS.block), pull: 1, isCharged: false });
    while (engine.getState().traps.block === null) run(engine, TICK);
    expect(engine.getState().raiders).toContain(under);
    run(engine, BLOCK_FALLS_S + 0.05);
    expect(engine.getState().raiders).not.toContain(under);
  });

  it('rests the bowl after each charge', () => {
    const engine = started();
    expect(engine.takeCharge()).toBe(true);
    expect(engine.takeCharge()).toBe(false);
    run(engine, rules.BOWL_REST_S + 0.1);
    expect(engine.takeCharge()).toBe(true);
  });

  it('gives volleys for a lantern, and a volley is one shot of three arrows', () => {
    const engine = started();
    facing(engine, 'grunt', -16, 5);
    engine.getState().lanterns = [{ id: 1, pos: { x: 0, y: 1.2, z: -14 }, heading: 1, ageS: 0 }];
    shoot(engine, { x: 0.7, y: 1.2, z: -14 });
    expect(engine.getState().archers[0].volleys).toBe(rules.VOLLEYS_PER_LANTERN);
    const [{ shots }] = engine.getState().archers;
    engine.loose({ pos: EYE, dir: { x: 0, y: 0, z: -1 }, pull: 1, isCharged: false });
    expect(engine.getState().arrows).toHaveLength(3);
    expect(engine.getState()).toMatchObject({ archers: [{ shots: shots + 1, volleys: rules.VOLLEYS_PER_LANTERN - 1 }] });
  });

  it('multiplies the points of a streak and loses it with a miss', () => {
    const engine = started();
    for (let i = 0; i < rules.STREAK_STEP; i++) shoot(engine, eyeAt(facing(engine, 'grunt')));
    expect(engine.getState().archers[0].multiplier).toBe(2);
    facing(engine, 'grunt', -16, 5);
    expect(shoot(engine, { x: -1, y: YARD_Y, z: -10 }).map(({ type }) => type)).toContain('streak-lost');
    expect(engine.getState()).toMatchObject({ archers: [{ streak: 0, multiplier: 1 }] });
  });

  it('ends with the machines inside, and shows it before the gong starts again', () => {
    const engine = started();
    while (engine.getState().status !== 'gameover') run(engine, TICK);
    const { score } = engine.getState();
    expect(engine.getState().raiders.length).toBeGreaterThan(0);
    shoot(engine, rules.GONG);
    expect(engine.getState()).toMatchObject({ status: 'gameover', score });
    run(engine, 30);
    expect(engine.getState().raiders).toEqual([]);
  });

  it('is lost when nobody defends, and the gong starts again', () => {
    const engine = started();
    const events = run(engine, 120);
    expect(events.some(({ type }) => type === 'gameover')).toBe(true);
    expect(engine.getState()).toMatchObject({ status: 'gameover', gate: 0 });
    run(engine, rules.FALL_S);
    shoot(engine, rules.GONG);
    expect(engine.getState()).toMatchObject({ status: 'wave', wave: 1, gate: rules.GATE_MAX, score: 0 });
  });
});

/** A player who shoots every `everyS` seconds at the closest raider and errs by up to `errorM` at 10 m. */
function play(everyS: number, errorM: number): { engine: VoltBowEngine; seconds: number } {
  const engine = started();
  let seed = 7;
  const random = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let waitS = 0;
  let seconds = 0;
  while (['wave', 'break'].includes(engine.getState().status) && seconds < 3600) {
    engine.step(TICK);
    seconds += TICK;
    waitS -= TICK;
    const [target] = [...engine.getState().raiders].sort((a, b) => metersLeft(a) - metersLeft(b));
    if (waitS > 0 || !target) continue;
    waitS = everyS;
    const far = distance(EYE, target.pos);
    const lead = target.isAttacking ? 0 : (target.speed * far) / launchSpeed(1);
    const at = eyeAt(target);
    const off = (errorM * far) / 10;
    engine.loose({ pos: EYE, dir: aimAt({ x: at.x + Math.sin(target.yaw) * lead + random() * off, y: at.y + random() * off, z: at.z + Math.cos(target.yaw) * lead }), pull: 1, isCharged: false });
  }
  return { engine, seconds };
}

/** A whole run of a good archer takes seconds of computing. */
const LONG_RUN_MS = 20_000;

describe('balance', () => {
  it('has no last wave, but nobody holds out for ever', () => {
    const { engine } = play(1.2, 0.15);
    expect(engine.getState().wave).toBeGreaterThan(rules.WAVES.length);
    expect(engine.getState().status).toBe('gameover');
  }, LONG_RUN_MS);

  it('takes a decent archer past the waves written by hand', () => {
    const { engine, seconds } = play(1.8, 0.3);
    expect(engine.getState().wave).toBeGreaterThan(rules.WAVES.length);
    expect(seconds).toBeGreaterThan(240);
    expect(seconds).toBeLessThan(720);
  });

  it('lets a beginner get past the first two waves', () => {
    const { engine } = play(3.2, 0.75);
    expect(engine.getState().wave).toBeGreaterThanOrEqual(3);
  });

  it('counts the streak of each archer apart, and shares the score', () => {
    const engine = started();
    facing(engine, 'grunt', -12);
    const shot = { pos: EYE, dir: aimAt(bodyOf(engine.getState().raiders.at(-1)!)), pull: 1, isCharged: false, archer: 1 };
    engine.loose(shot);
    run(engine, 1);
    const [first, second] = engine.getState().archers;
    expect([first.hits, second.hits, second.streak]).toEqual([0, 1, 1]);
    expect(engine.getState().score).toBeGreaterThan(0);
  });

  it('makes up for the time that a shot took to arrive', () => {
    const late = started();
    const onTime = started();
    const shot = { pos: EYE, dir: aimAt({ x: 0, y: YARD_Y, z: -16 }), pull: 1, isCharged: false, archer: 1 };
    onTime.loose(shot);
    run(onTime, 0.25);
    late.loose({ ...shot, lateS: 0.25 });
    const [a, b] = [onTime, late].map((engine) => engine.getState().arrows.at(-1)!.pos);
    expect(distance(a, b)).toBeLessThan(0.4);
  });
});
