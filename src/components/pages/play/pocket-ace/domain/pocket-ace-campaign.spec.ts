import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from './pocket-ace.engine';
import type { PocketAceEnemy, Vec3 } from './pocket-ace.types';
import { add, distance, normalize, scale, sub } from './engine/vec';

const DT = 1 / 60;
const CENTER: Vec3 = { x: 0.05, y: 1.3, z: -0.5 };

/** Steers away from the closest bullets, mines, sparks and lasers, and drifts back to the middle. */
function dodge(engine: PocketAceEngine, speed: number): Vec3 {
  const { ship, bullets, enemies } = engine.getState();
  let push = scale(sub(CENTER, ship.pos), 2.5);
  const flee = (pos: Vec3, vel: Vec3, r: number) => {
    const soon = add(pos, scale(vel, 0.12));
    const away = sub(ship.pos, soon);
    const gap = distance(soon, ship.pos);
    if (gap < r) push = add(push, scale(normalize(away), ((r - gap) / r) * 9));
  };
  for (const b of bullets) flee(b.pos, b.vel, 0.22);
  for (const e of enemies) if (e.kind === 'spark' || e.kind === 'mine') flee(e.pos, e.vel, 0.4);
  for (const { laser, pos } of enemies) {
    if (!laser) continue;
    const { u, v } = laser;
    const n = normalize({ x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x });
    const d = sub(ship.pos, pos);
    const off = d.x * n.x + d.y * n.y + d.z * n.z;
    if (Math.abs(off) < 0.2) push = add(push, scale(n, (off < 0 ? -1 : 1) * 4));
  }
  const len = Math.min(speed, Math.hypot(push.x, push.y, push.z));
  return add(ship.pos, scale(normalize(push), len * DT));
}

function bestTarget({ ship, enemies }: ReturnType<PocketAceEngine['getState']>): PocketAceEnemy | undefined {
  const open = enemies.filter((e) => !e.isShielded);
  return [...open].sort((a, b) => distance(a.pos, ship.pos) - distance(b.pos, ship.pos))[0];
}

/** Plays a run to its end. `isSafe` refills the shields, to measure the waves and not the bot. */
function play(engine: PocketAceEngine, isSafe: boolean, maxS: number) {
  const waves: string[] = [];
  let hits = 0;
  let maxBullets = 0;
  let t = 0;
  let startedS = 0;
  for (; t < maxS; t += DT) {
    const s = engine.getState();
    if (isSafe) s.shields = 3;
    const target = bestTarget(s);
    const wanted = target ? normalize(sub(target.pos, s.ship.pos)) : s.ship.dir;
    engine.setShip(dodge(engine, 1.4), normalize(add(scale(s.ship.dir, 0.85), scale(wanted, 0.15))));
    const events = engine.step(DT);
    if (s.charges === 4 && s.enemies.length > 0) engine.special();
    for (const { type } of events) {
      if (type === 'ship-hit') hits += 1;
      if (type !== 'wave-clear') continue;
      waves.push(`${s.sector + 1}-${s.waveInSector} ${Math.round(t - startedS)}s hits ${hits}`);
      startedS = t;
    }
    maxBullets = Math.max(maxBullets, s.bullets.length);
    if (s.status !== 'playing') break;
  }
  return { waves, hits, maxBullets, minutes: t / 60, state: engine.getState() };
}

describe('whole campaign', () => {
  it('can be finished, within a sensible time and the bullet budget', () => {
    const engine = new PocketAceEngine(11);
    engine.startGame();
    const { state, minutes, maxBullets, waves } = play(engine, true, 30 * 60);
    if (process.env['ACE_LOG']) console.error(JSON.stringify({ waves, minutes, maxBullets, score: state.score }, null, 1));
    expect(state.status).toBe('victory');
    expect(minutes).toBeGreaterThan(5);
    expect(minutes).toBeLessThan(18);
    expect(maxBullets).toBeLessThan(600);
  });
});
