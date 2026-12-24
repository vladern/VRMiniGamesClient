import type { Vec3 } from '../../../domain/volt-bow.types';
import type { Burst, FireworkEvent, Rocket } from './firework-show.types';

const PAIRS: readonly (readonly [string, string])[] = [
  ['#4df0ff', '#ffffff'], ['#ff4fb8', '#ffd23f'], ['#ffb43a', '#ff5a2a'], ['#9b6bff', '#4df0ff'], ['#5dff8f', '#ffffff'], ['#ff4f5e', '#ffd9a0'],
];
const SHAPES = ['ball', 'ball', 'ring', 'willow'] as const;
const EVERY_S = { least: 0.3, most: 0.8 };
export const BURST_S = 2.2;
/** They go up from behind the yard and open over it, in front of the player. */
const SKY = { x: 8.5, low: 5, high: 9, near: -15, far: -22 };
const GROUND_Y = -4;

/** Decides when and where each firework goes up and opens. */
export class FireworkShow {
  rockets: Rocket[] = [];
  bursts: Burst[] = [];
  private nextS = 0;
  private made = 0;

  constructor(private readonly random: () => number = Math.random) {}

  /** What has just gone up or opened. With `isOn` false no more go up, but the ones in the sky end well. */
  step(dt: number, isOn: boolean): FireworkEvent[] {
    const events: FireworkEvent[] = [];
    for (const each of [...this.rockets, ...this.bursts]) each.ageS += dt;
    this.bursts = this.bursts.filter(({ ageS }) => ageS < BURST_S);
    for (const { to, ageS, flightS, color } of this.rockets) {
      if (ageS < flightS) continue;
      const seed = ++this.made;
      const pair = PAIRS.find(([first]) => first === color) ?? PAIRS[0];
      this.bursts.push({ at: to, ageS: 0, colors: pair, shape: SHAPES[seed % SHAPES.length], seed });
      events.push({ type: 'firework', at: to });
    }
    this.rockets = this.rockets.filter(({ ageS, flightS }) => ageS < flightS);
    this.nextS = isOn ? this.nextS - dt : 0;
    if (!isOn || this.nextS > 0) return events;
    this.nextS = this.between(EVERY_S.least, EVERY_S.most);
    const to: Vec3 = { x: this.between(-SKY.x, SKY.x), y: this.between(SKY.low, SKY.high), z: this.between(SKY.far, SKY.near) };
    const from = { x: to.x * 0.8, y: GROUND_Y, z: to.z };
    this.rockets.push({ from, to, ageS: 0, flightS: this.between(0.75, 1.1), color: PAIRS[Math.floor(this.random() * PAIRS.length) % PAIRS.length][0] });
    events.push({ type: 'rocket', at: from });
    return events;
  }

  private between(least: number, most: number): number {
    return least + (most - least) * this.random();
  }
}
