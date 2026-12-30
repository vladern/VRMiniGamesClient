import { describe, expect, it } from 'vitest';
import { BANNER_S, OVERDRIVE_CHARGES, SHOT_EVERY_S } from './pocket-ace.constants';
import { CAMPAIGN } from './pocket-ace-waves.constants';
import { PocketAceEngine } from './pocket-ace.engine';
import type { BossKind, EnemyKind, PocketAceEnemy } from './pocket-ace.types';
import { normalize, sub } from './engine/vec';

const DT = 1 / 60;
const ESCORTS: readonly EnemyKind[] = ['bloom', 'fan', 'sower', 'scissor', 'warden'];

function run(engine: PocketAceEngine, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += DT) {
    each?.();
    engine.step(DT);
  }
}

/** The fight of the campaign against one boss, already in place, with a ship that cannot be hurt. */
function fight(kind: BossKind): { engine: PocketAceEngine; boss: PocketAceEnemy } {
  const engine = new PocketAceEngine(4, CAMPAIGN.filter(({ boss }) => boss === kind));
  engine.startGame();
  engine.setShip({ x: 0, y: 1.2, z: -0.45 }, { x: 0, y: 1, z: 0.1 });
  engine.getState().invulnerableS = 1e6;
  run(engine, BANNER_S + 2.2);
  const boss = engine.getState().enemies.find((e) => e.kind === kind);
  if (!boss) throw new Error(`${kind} did not come`);
  return { engine, boss };
}

const escorts = (engine: PocketAceEngine) => engine.getState().enemies.filter((e) => ESCORTS.includes(e.kind)).length;

/** Bullets in the room on average, for `seconds`, while nobody shoots back. */
function pressure(engine: PocketAceEngine, seconds: number): number {
  let sum = 0;
  let steps = 0;
  run(engine, seconds, () => {
    sum += engine.getState().bullets.length;
    steps += 1;
  });
  return sum / steps;
}

describe('bosses', () => {
  it.each<BossKind>(['hive', 'prism', 'reactor'])('%s falls in less than half a minute of good aim, so it is no bullet sponge', (kind) => {
    const { boss } = fight(kind);
    expect(boss.maxHp * SHOT_EVERY_S).toBeLessThan(30);
  });

  it.each<BossKind>(['hive', 'prism', 'reactor'])('%s calls for help once when it loses half its life', (kind) => {
    const { engine, boss } = fight(kind);
    engine.getState().enemies = [boss];
    run(engine, 0.5);
    const before = escorts(engine);
    boss.hp = boss.maxHp / 2 - 1;
    run(engine, 0.5);
    const called = escorts(engine);
    expect(called).toBeGreaterThan(before);
    run(engine, 3);
    expect(escorts(engine)).toBe(called);
  });

  // The Reactor adds lasers and sparks to its bullets, so it doesn't need more of them than the Prism.
  it('puts more fire in the room after the first boss', () => {
    const [hive, prism, reactor] = (['hive', 'prism', 'reactor'] as const).map((kind) => {
      const { engine, boss } = fight(kind);
      engine.getState().enemies = [boss];
      boss.hp = boss.maxHp / 2 - 1;
      return pressure(engine, 12);
    });
    expect(prism).toBeGreaterThan(hive);
    expect(reactor).toBeGreaterThan(hive);
  });

  it('fires rings from inside the cage of the prism, where it used to be harmless', () => {
    const { engine, boss } = fight('prism');
    const volleys = { caged: 0 };
    for (let t = 0; t < 14; t += DT) {
      const isCaged = boss.isShielded;
      const fired = engine.step(DT).some((e) => e.type === 'volley' && e.kind === 'prism');
      if (fired && isCaged) volleys.caged += 1;
    }
    expect(volleys.caged).toBeGreaterThan(2);
  });

  it('never loses half its life to a single overdrive', () => {
    const { engine, boss } = fight('hive');
    engine.getState().enemies = [boss];
    const aim = () => engine.setShip(engine.getState().ship.pos, normalize(sub(boss.pos, engine.getState().ship.pos)));
    aim();
    engine.getState().charges = OVERDRIVE_CHARGES;
    engine.special();
    const start = boss.hp;
    run(engine, 3, () => {
      aim();
      engine.getState().shots = [];
    });
    expect(start - boss.hp).toBeGreaterThan(30);
    expect(start - boss.hp).toBeLessThan(boss.maxHp / 2);
  });
});
