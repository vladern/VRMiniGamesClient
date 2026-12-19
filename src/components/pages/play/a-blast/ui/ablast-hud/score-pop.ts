import { popScale } from '../scene/ablast-motion';

/** Size of the score, which jumps for a moment each time it changes. */
export class ScorePop {
  private score = 0;
  private changedS = -1;

  constructor(private readonly reducedMotion: boolean) {}

  scale(score: number, nowS: number): number {
    if (score !== this.score) {
      this.score = score;
      this.changedS = nowS;
    }
    return popScale(this.changedS < 0 ? -1 : nowS - this.changedS, this.reducedMotion);
  }
}
