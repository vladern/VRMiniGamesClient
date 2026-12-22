import type { GrabStep } from './beam-grab.types';

const HINTS = {
  grab: 'Hold the trigger to grab the block',
  carry: 'Move your hand to carry it. Stick: turn it',
  slam: 'Flick your hand down to slam it',
} as const;

/** Teaches the beam one step at a time, inside the headset, until the player has done each once. */
export class BeamCoach {
  private lesson: keyof typeof HINTS | null = 'grab';

  get hint(): string {
    return this.lesson ? HINTS[this.lesson] : '';
  }

  watch({ event }: GrabStep, hasMoved: boolean): void {
    if (event === 'slam') this.lesson = null;
    else if (event === 'grab' && this.lesson === 'grab') this.lesson = 'carry';
    else if (hasMoved && this.lesson === 'carry') this.lesson = 'slam';
  }
}
