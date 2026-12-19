import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { PongMatchMeta } from '../../domain/pong.types';

type Totals = Pick<PongMatchMeta, 'p1Score' | 'p2Score'> & { rally: number };

/** Sounds for a match that only reports its totals: each change since the last look is a hit or a point. */
export class ScoreSounds {
  private last: Totals = { rally: 0, p1Score: 0, p2Score: 0 };

  constructor(private readonly sound: SoundPlayer) {}

  /** Call on a new match, or with the totals of a match that is already going. */
  reset(totals: Totals = { rally: 0, p1Score: 0, p2Score: 0 }): void {
    this.last = { rally: totals.rally, p1Score: totals.p1Score, p2Score: totals.p2Score };
  }

  /** Returns who scored, if someone did. */
  update(totals: Totals, pan: number, hitByP1: boolean): 'P1' | 'P2' | null {
    if (totals.rally > this.last.rally) this.sound.playPaddleHit(totals.rally, pan, hitByP1);
    const scorer = totals.p1Score > this.last.p1Score ? 'P1' : totals.p2Score > this.last.p2Score ? 'P2' : null;
    if (scorer) this.sound.playScore(scorer === 'P1');
    this.reset(totals);
    return scorer;
  }
}
