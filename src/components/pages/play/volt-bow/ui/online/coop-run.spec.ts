import { describe, expect, it } from 'vitest';
import { launchSpeed, tipAtLaunch } from '../../domain/engine/arrow-flight';
import { distance, sub, unit } from '../../domain/engine/vec';
import { GONG } from '../../domain/volt-bow.constants';
import type { Vec3, VoltBowEvent } from '../../domain/volt-bow.types';
import type { CoopChannel } from './coop-link.types';
import { CoopRun } from './coop-run';

const TICK = 1 / 60;
const EYE = { x: 0, y: 1.6, z: 0 };
const POSE = { eye: EYE, ahead: { x: 0, y: 0, z: -1 }, bow: null };

/** Straight enough for something this close. */
function shotAt(target: Vec3, from = EYE) {
  const far = distance(target, tipAtLaunch(from, unit(sub(target, from)), 1));
  const t = far / launchSpeed(1);
  return { pos: from, dir: unit(sub({ ...target, y: target.y + 4.9 * t * t }, from)), pull: 1, isCharged: false };
}

/** Two pages with a network between them that is late and loses packets. */
class Table {
  nowS = 0;
  isCut = false;
  status = 'connected';
  sent = 0;
  private readonly road: { to: 0 | 1; atS: number; json: string }[] = [];
  private readonly inbox: (Record<string, unknown> | null)[] = [null, null];
  readonly runs = [new CoopRun(this.side(0)), new CoopRun(this.side(1))] as const;
  readonly heard: [VoltBowEvent[], VoltBowEvent[]] = [[], []];

  constructor(
    private readonly lagS = 0.06,
    private readonly loses = 5
  ) {}

  play(seconds: number, isPaused: readonly [boolean, boolean] = [false, false], silent?: 0 | 1): void {
    for (let t = 0; t < seconds; t += TICK) {
      this.nowS += TICK;
      while (this.road.length > 0 && this.road[0].atS <= this.nowS) {
        const { to, json } = this.road.shift()!;
        this.inbox[to] = JSON.parse(json) as Record<string, unknown>;
      }
      this.runs.forEach((run, i) => {
        // The clocks of two devices have nothing to do with each other.
        if (i !== silent) this.heard[i].push(...run.step({ dt: TICK, nowS: this.nowS + i * 1000, pose: POSE, isPaused: isPaused[i] }));
      });
    }
  }

  private side(i: 0 | 1): CoopChannel {
    return {
      role: () => (i ? 'guest' : 'host'),
      status: () => this.status,
      opponentName: () => (i ? 'Ana' : 'Leo'),
      opponentState: () => this.inbox[i],
      sendState: (state) => {
        if (this.isCut || ++this.sent % this.loses === 0) return;
        this.road.push({ to: i ? 0 : 1, atS: this.nowS + this.lagS, json: JSON.stringify(state) });
      },
    };
  }
}

const types = (events: readonly VoltBowEvent[]) => events.map(({ type }) => type);

describe('a run of two', () => {
  it('starts for both when the guest rings the gong', () => {
    const table = new Table();
    table.play(0.5);
    const [host, guest] = table.runs;
    expect([host.partner?.name, guest.partner?.name]).toEqual(['Leo', 'Ana']);
    expect(guest.loose(shotAt(GONG)).map(({ type }) => type)).toEqual(['shot']);
    table.play(1.5);
    expect([host.getState().status, guest.getState().status]).toEqual(['wave', 'wave']);
    // Each thing is heard once, although it comes in many packets.
    expect(types(table.heard[1]).filter((type) => type === 'gong')).toEqual(['gong']);
    expect(types(table.heard[0]).filter((type) => type === 'shot')).toEqual(['shot']);
    expect(types(table.heard[1])).not.toContain('shot');
  });

  it('shows both the same machines, although the news are late', () => {
    const table = new Table(0.09);
    table.play(0.5);
    table.runs[0].loose(shotAt(GONG));
    table.play(12);
    const [mine, theirs] = table.runs.map((run) => run.getState());
    expect(mine.raiders.length).toBeGreaterThan(2);
    expect(theirs.raiders.map(({ id }) => id)).toEqual(mine.raiders.map(({ id }) => id));
    for (const [i, raider] of theirs.raiders.entries()) expect(distance(raider.pos, mine.raiders[i].pos)).toBeLessThan(0.25);
  });

  it('gives the guest the points of a machine they hit where they saw it', () => {
    const table = new Table(0.08);
    table.play(0.5);
    table.runs[0].loose(shotAt(GONG));
    table.play(9);
    const [host, guest] = table.runs;
    const target = guest.getState().raiders[0];
    const from = { x: target.pos.x, y: target.pos.y + 0.9, z: target.pos.z + 2.5 };
    guest.loose({ pos: from, dir: { x: 0, y: 0, z: -1 }, pull: 1, isCharged: false });
    table.play(0.6);
    expect(host.getState().archers[1].hits).toBe(1);
    expect(host.crewMate()).toBe('Leo');
    expect(guest.getState().score).toBe(host.getState().score);
    expect(guest.getState().raiders.some(({ id }) => id === target.id)).toBe(false);
  });

  it('stops for both when one of them pauses or goes silent', () => {
    const table = new Table();
    table.play(0.5);
    table.runs[0].loose(shotAt(GONG));
    table.play(3);
    table.play(0.5, [false, true]);
    const { at } = table.runs[0].getState().raiders[0];
    table.play(1, [false, true]);
    expect(table.runs[0].isPartnerPaused).toBe(true);
    expect(table.runs[0].getState().raiders[0].at).toBe(at);
    table.play(3, [false, false], 1);
    expect(table.runs[0].isWaiting).toBe(true);
    table.play(0.5);
    expect(table.runs[0].isWaiting).toBe(false);
  });

  it('lets the host go on alone, and tells the guest that there is no run anymore', () => {
    const table = new Table();
    table.play(0.5);
    table.runs[0].loose(shotAt(GONG));
    table.play(2);
    table.isCut = true;
    table.play(11);
    const [host, guest] = table.runs;
    expect([host.partner, host.isWaiting, host.crewMate()]).toEqual([null, false, undefined]);
    expect(guest.isOver).toBe(true);
    table.status = 'idle';
    table.play(0.1);
    expect([guest.seat, guest.isOver, guest.getState().status]).toEqual([0, false, 'ready']);
  });

  it('sends about twenty packets a second', () => {
    const table = new Table();
    table.play(2);
    expect(table.sent).toBeGreaterThan(50);
    expect(table.sent).toBeLessThan(90);
  });
});
