import type { AblastBullet, Vec3 } from '../../domain/ablast.types';
import { edgeCue, findThreats } from './ablast-threat';
import type { ThreatCue } from './ablast-threat.types';

/** Anything outside a ~70 degree cone keeps its arrow, so shots near the edge still get one. */
const TAN_HALF_VIEW = Math.tan((35 * Math.PI) / 180);
const URGENT = 0.75;

/** "Spider sense": the enemy shots that will pass near the head, and which of them deserve a warning now. */
export class ThreatWatch {
  private readonly seen = new Set<number>();

  /** `toView` turns a point of the world into camera space. */
  cues(bullets: readonly AblastBullet[], head: Vec3, toView: (point: Vec3) => Vec3): ThreatCue[] {
    return findThreats(bullets, head).flatMap((threat) => {
      const bullet = bullets.find((b) => b.id === threat.id);
      return bullet ? [{ ...threat, ...edgeCue(toView(bullet), TAN_HALF_VIEW * 1.25, TAN_HALF_VIEW) }] : [];
    });
  }

  /** The new ones the player can't see or that are about to hit. Each shot warns once at most. */
  newWarnings(cues: ThreatCue[], bullets: readonly AblastBullet[]): ThreatCue[] {
    const fresh = cues.filter((cue) => !this.seen.has(cue.id));
    for (const cue of fresh) this.seen.add(cue.id);
    for (const id of this.seen) if (!bullets.some((b) => b.id === id)) this.seen.delete(id);
    return fresh.filter((cue) => !cue.inView || cue.urgency > URGENT);
  }
}
