import { describe, expect, it } from 'vitest';
import { VoltBowEngine } from '../../domain/volt-bow.engine';
import { newArcher } from '../../domain/engine/archer';
import { newRaider } from '../../domain/engine/raider-march';
import { routeLength } from '../../domain/engine/route';
import type { Raider, RaiderKind, VoltBowState } from '../../domain/volt-bow.types';
import { accuracy, boardText } from './board-text';
import { hintFor } from './hint-for';
import { fightLevel, trackFor } from './fight-level';
import { soundFor } from './sound-for';
import { WarCries } from './war-cries';

const state = (changes: Partial<VoltBowState>): VoltBowState => ({ ...new VoltBowEngine().getState(), ...changes });

describe('boardText', () => {
  it('says how to start', () => {
    expect(boardText(state({})).lines[0]).toContain('GONG');
  });

  it('shows what is left of the gate', () => {
    const [, bar] = boardText(state({ status: 'wave', wave: 1, gate: 31 })).lines;
    expect(bar).toContain('████░░░░░░');
  });

  it('compares a run that ends with the best one', () => {
    const over = state({ status: 'gameover', wave: 6, score: 900, fallenS: 9, archers: [{ ...newArcher(), shots: 8, hits: 6 }] });
    expect(boardText({ ...over, fallenS: 1 }).lines[0]).toBe('THE GATE HAS FALLEN');
    expect(boardText(over, { best: { wave: 8, score: 1500 } }).lines).toEqual(['WAVE 6 · 900 · 75% HITS', 'BEST: WAVE 8 · 1500', 'GONG: TRY AGAIN']);
    expect(boardText(over, { best: { wave: 6, score: 900 }, place: 3 }).lines[1]).toBe('NEW RECORD · WORLD #3');
    expect(accuracy(newArcher())).toBe(0);
  });
});

describe('hintFor', () => {
  it('teaches one step at a time and then goes away', () => {
    expect(hintFor(state({}), null, { isInVr: true, hasShot: false, lightKey: null })[0]).toContain('CONTROLLERS');
    expect(hintFor(state({}), null, { isInVr: false, hasShot: false, lightKey: null })[0]).toContain('HOLD');
    expect(hintFor(state({ status: 'wave', score: 100 }), null, { isInVr: true, hasShot: true, lightKey: null })).toEqual([]);
  });
});

describe('soundFor', () => {
  it('sounds on the side where it happens, and weaker from afar', () => {
    const near = soundFor({ type: 'raider-down', at: { x: -2, y: -3, z: -7 } })!;
    const far = soundFor({ type: 'raider-down', at: { x: -2, y: -3, z: -28 } })!;
    expect(near[1].pan).toBeLessThan(far[1].pan!);
    expect(near[1].volume).toBeGreaterThan(far[1].volume!);
  });
});

describe('the music', () => {
  it('changes when the brutes come, and again every three waves', () => {
    expect([1, 3, 4, 6, 7, 10].map((wave) => trackFor(state({ wave })).now)).toEqual(['march', 'march', 'siege', 'siege', 'march', 'siege']);
  });

  it('grows with the fight and rests with the player', () => {
    const raiders = [newRaider(1, 'grunt', 'ramp', 0, 1)];
    const calm = fightLevel(state({ status: 'break' }));
    const fight = fightLevel(state({ status: 'wave', raiders }));
    expect(fightLevel(state({}))).toBe(0);
    expect(fight).toBeGreaterThan(calm);
    expect(fightLevel(state({ status: 'wave', raiders: raiders.map((raider) => ({ ...raider, isAttacking: true })) }))).toBeGreaterThan(fight);
    expect(fightLevel(state({ status: 'wave', raiders: Array(20).fill(raiders[0]), gate: 10 }))).toBe(1);
  });
});

describe('WarCries', () => {
  const near = (id: number, kind: RaiderKind = 'grunt', left = 10): Raider => ({ ...newRaider(id, kind, 'ramp', 0, 1), at: routeLength('ramp') - left });

  it('waits until a raider comes near', () => {
    const cries = new WarCries();
    expect(cries.next([near(1, 'grunt', 30)], 1)).toBeNull();
    expect(cries.next([near(1)], 1)).toMatchObject({ sample: 'howl', raider: 1 });
  });

  it('lets each raider shout once, with a rest between them', () => {
    const cries = new WarCries(() => 0);
    const both = [near(1), near(2)];
    expect(cries.next(both, 0.1)?.raider).toBe(1);
    expect(cries.next(both, 1)).toBeNull();
    expect(cries.next(both, 4)?.raider).toBe(2);
    expect(cries.next(both, 60)).toBeNull();
  });

  it('gives way to a brute', () => {
    const cries = new WarCries(() => 1);
    cries.next([near(1)], 0.1);
    expect(cries.next([near(2), near(3, 'brute')], 2.1)).toMatchObject({ sample: 'roar', raider: 3 });
  });
});
