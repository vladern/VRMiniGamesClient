import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { BURSTS, EMBERS, FLAMES, FLAMES_FRAGMENT, FLAMES_VERTEX, PUFFS, PUFF_S, SHEETS, SMOKE, SMOKE_FRAGMENT, SMOKE_VERTEX } from './siege-fire.constants';
import type { FireBurst } from './siege-fire.types';

const CATCH_S = 1.4;
const EMBER_S = 3.2;
/** The wind takes the smoke and the embers away from the player. */
const WIND = { x: 0.5, z: -0.35 };

/** A number from 0 to 1 that is always the same for the same place in the list. */
const share = (i: number): number => Math.abs((Math.sin(i * 127.1 + 1) * 43758.5453) % 1);

/** The gate burns once it has fallen: explosions, flames that spread along the wall, smoke and embers. Two draw calls. */
export class SiegeFire {
  readonly group: ThreeObject;
  /** From 0 to 1, how much light it gives now. */
  light = 0;
  private readonly time = { value: 0 };
  private readonly flames: InstancePool;
  private readonly smoke: InstancePool;
  private lastS = 0;

  constructor(T: Three) {
    const see = { transparent: true, depthWrite: false };
    const fire = new T.ShaderMaterial({ ...see, vertexShader: FLAMES_VERTEX, fragmentShader: FLAMES_FRAGMENT, uniforms: { time: this.time }, blending: T.AdditiveBlending, side: T.DoubleSide });
    this.flames = new InstancePool(T, new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), fire, FLAMES.length * SHEETS + EMBERS);
    this.smoke = new InstancePool(T, new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...see, vertexShader: SMOKE_VERTEX, fragmentShader: SMOKE_FRAGMENT }), SMOKE.length * PUFFS);
    this.smoke.mesh.renderOrder = 2;
    this.flames.mesh.renderOrder = 3;
    this.group = new T.Group();
    this.group.add(this.smoke.mesh, this.flames.mesh);
  }

  /** `fallenS`: seconds since the gate fell, 0 while it stands. Returns what has just blown up. */
  draw(fallenS: number, dt: number): readonly FireBurst[] {
    const bursts = BURSTS.filter(({ atS }) => this.lastS < atS && fallenS >= atS).map(({ at, size }): FireBurst => ({ type: 'blast', at, size }));
    this.lastS = fallenS;
    this.time.value += dt;
    const { value: now } = this.time;
    this.light = Math.min(1, fallenS / 3) * (0.82 + 0.12 * Math.sin(now * 11) + 0.08 * Math.sin(now * 23.7));
    for (const pool of [this.flames, this.smoke]) pool.begin();
    if (fallenS > 0) {
      FLAMES.forEach((flame, i) => this.burn(flame, fallenS, i));
      for (let i = 0; i < EMBERS; i++) this.ember(i, fallenS);
      SMOKE.forEach((column, i) => this.rise(column, fallenS, i));
    }
    for (const pool of [this.flames, this.smoke]) pool.end();
    return bursts;
  }

  dispose(): void {
    for (const pool of [this.flames, this.smoke]) pool.dispose();
  }

  private burn({ atS, x, y, z, high }: (typeof FLAMES)[number], fallenS: number, place: number): void {
    const power = Math.min(1, (fallenS - atS) / CATCH_S);
    if (power <= 0) return;
    for (let i = 0; i < SHEETS; i++) {
      const seed = place * SHEETS + i;
      const side = (i - (SHEETS - 1) / 2) * high * 0.24;
      const { next } = this.flames;
      next.position.set(x + (i % 2) * 0.12, y - 0.05, z + side);
      next.scale.set(high * 0.62, high * (i % 2 ? 1 : 0.72) * (0.9 + 0.2 * share(seed)), 1);
      this.flames.push('#ffffff', 1, [share(seed), power, 0, 0]);
    }
  }

  private ember(i: number, fallenS: number): void {
    const { atS, x, y, z, high } = FLAMES[i % FLAMES.length];
    const clock = (fallenS - atS) / EMBER_S - share(i + 40);
    if (clock < 0) return;
    const age = clock % 1;
    const sway = Math.sin(fallenS * 2.3 + i * 1.7) * 0.35 * age;
    const { next } = this.flames;
    next.position.set(x + (share(i) - 0.5) * 0.8 + WIND.x * age * 3 + sway, y + high * 0.4 + age * (2.6 + 2.4 * share(i + 7)), z + (share(i + 3) - 0.5) * 1.4 + WIND.z * age * 3);
    next.scale.setScalar(0.05 + 0.06 * share(i + 11));
    this.flames.push('#ffffff', 1, [0, (1 - age) * (0.6 + 0.4 * Math.sin(fallenS * 19 + i)), 1, 0]);
  }

  private rise({ atS, x, y, z, wide }: (typeof SMOKE)[number], fallenS: number, column: number): void {
    // From the oldest, that is behind and over the rest, to the youngest.
    const clock = (fallenS - atS) / PUFF_S;
    const puffs = Array.from({ length: PUFFS }, (_, i) => ({ i, turns: clock - i / PUFFS })).filter(({ turns }) => turns >= 0);
    for (const { i, age } of puffs.map(({ i, turns }) => ({ i, age: turns % 1 })).sort((a, b) => b.age - a.age)) {
      const seed = share(column * PUFFS + i);
      const { next } = this.smoke;
      next.position.set(x + WIND.x * age * 6 + (seed - 0.5) * wide * 0.6, y + age * 9.5, z + WIND.z * age * 6);
      next.scale.setScalar(wide * (1.3 + 3.4 * age));
      this.smoke.push('#ffffff', 1, [seed, age, (seed - 0.5) * 2 + age * 1.2, 0.9 * Math.min(1, age * 9) * (1 - age) ** 0.8]);
    }
  }
}
