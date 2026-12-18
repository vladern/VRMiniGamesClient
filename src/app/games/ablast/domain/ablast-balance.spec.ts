import { describe, expect, it } from 'vitest';
import { AblastEngine } from './ablast.engine';

/**
 * Balance guard. A mediocre stationary bot (one shot every 0.7 s, half of them miss) plays the
 * campaign with shields refilled so it never dies. We measure the incoming fire it faces per wave
 * (enemy shots per second), which is what makes a wave feel hard in VR.
 */
function firePressure(startSeed: number): number[] {
  const engine = new AblastEngine();
  engine.startGame();
  const st = engine.getState();
  let seed = startSeed;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pressure: number[] = [];
  let wave = 1;
  let shots = 0;
  let t = 0;
  let t0 = 0;
  let cd = 0;
  for (let i = 0; i < 100_000 && st.status === 'playing'; i++) {
    st.health = st.maxHealth;
    st.pickups.length = 0; // Weapons only make it easier; measure the baseline.
    cd -= 0.04;
    t += 0.04;
    if (cd <= 0 && st.enemies.length) {
      cd = 0.7;
      const e = st.enemies[Math.floor(rnd() * st.enemies.length)];
      const miss = rnd() < 0.5 ? 1.5 : 0;
      engine.firePlayerShot({ x: 0, y: 1.4, z: 0 }, { x: e.x + miss, y: e.y - 1.4, z: e.z });
    }
    for (const ev of engine.step(0.04)) if (ev.type === 'enemy-shoot') shots++;
    if (st.wave !== wave || st.status !== 'playing') {
      pressure.push(shots / Math.max(1, t - t0));
      shots = 0;
      t0 = t;
      wave = st.wave;
    }
  }
  return pressure;
}

describe('ablast balance', () => {
  it('ramps incoming fire smoothly across the normal waves', () => {
    const runs = [7, 11, 23, 42, 99, 1234].map(firePressure);
    const avg = runs[0].map((_, w) => runs.reduce((sum, r) => sum + (r[w] ?? 0), 0) / runs.length);
    expect(avg).toHaveLength(10);
    const normal = avg.filter((_, i) => i !== 4 && i !== 9);
    for (let i = 1; i < normal.length; i++) {
      // No wall between consecutive waves.
      expect(normal[i] - normal[i - 1]).toBeLessThanOrEqual(0.3);
    }
    // It does get harder (wave 9 at least twice wave 3), but stays well under one shot per second.
    expect(normal[normal.length - 1]).toBeGreaterThan(normal[2] * 2);
    expect(normal[normal.length - 1]).toBeLessThan(1.2);
  });
});
