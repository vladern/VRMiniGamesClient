/** Beyond this the song has really moved, for example after a pause; less is the frames shaking. */
const DRIFT_S = 0.04;

/** Tells the time of the audio clock at which each beat of the game sounds, without the shake of the frames. */
export class BeatClock {
  private anchor: { beat: number; time: number; bpm: number } | null = null;

  /** `now` is the audio time at which the game is at `beat`. True when the song jumped. */
  sync(beat: number, bpm: number, now: number): boolean {
    const jumped = !this.anchor || Math.abs(this.timeOf(beat) - now) > DRIFT_S;
    if (jumped) this.anchor = { beat, time: now, bpm };
    else if (this.anchor && this.anchor.bpm !== bpm) this.anchor = { beat, time: this.timeOf(beat), bpm };
    return jumped;
  }

  timeOf(beat: number): number {
    const { beat: from, time, bpm } = this.anchor ?? { beat: 0, time: 0, bpm: 60 };
    return time + ((beat - from) * 60) / bpm;
  }

  reset(): void {
    this.anchor = null;
  }
}
