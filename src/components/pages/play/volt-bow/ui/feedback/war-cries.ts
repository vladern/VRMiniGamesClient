import { eyeAt } from '../../domain/engine/raider-eye';
import { metersLeft } from '../../domain/engine/raider-march';
import type { VoltBowSample } from '../../domain/ports/volt-bow-audio.port';
import type { Raider, RaiderKind } from '../../domain/volt-bow.types';
import type { WarCry } from './war-cries.types';

const VOICE: Record<RaiderKind, VoltBowSample> = { grunt: 'howl', guard: 'order', brute: 'roar' };
/** They shout on the last stretch to the gate, not when they have just come out and nobody sees them. */
const CLOSE_M = 17;
const TOO_CLOSE_M = 2;
/** Silence between two cries: from the first number of seconds to the sum of both. */
const REST_S = { least: 4, more: 6 };
/** A brute doesn't wait that long. */
const BRUTE_REST_S = 2;

/** From time to time, a raider that comes near shouts. Each one does it once at most. */
export class WarCries {
  private readonly done = new Set<number>();
  private restS = 0;
  private sinceS = REST_S.least;

  constructor(private readonly random: () => number = Math.random) {}

  next(raiders: readonly Raider[], dt: number): WarCry | null {
    this.sinceS += dt;
    if (raiders.length === 0) this.done.clear();
    const near = raiders.filter((raider) => !this.done.has(raider.id) && this.isNear(raider));
    const raider = near.find(({ kind }) => kind === 'brute') ?? near[0];
    if (!raider || this.sinceS < (raider.kind === 'brute' ? BRUTE_REST_S : this.restS)) return null;
    this.done.add(raider.id);
    this.sinceS = 0;
    this.restS = REST_S.least + this.random() * REST_S.more;
    return { sample: VOICE[raider.kind], raider: raider.id, at: eyeAt(raider) };
  }

  private isNear(raider: Raider): boolean {
    const left = metersLeft(raider);
    return left < CLOSE_M && left > TOO_CLOSE_M;
  }
}
