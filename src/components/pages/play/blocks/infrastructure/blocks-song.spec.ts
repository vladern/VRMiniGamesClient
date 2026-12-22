import { describe, expect, it } from 'vitest';
import { SONG, STEPS_PER_BAR } from './blocks-song.constants';

describe('blocks song', () => {
  it('keeps each melody inside its bar, one note at a time', () => {
    for (const { lead } of SONG) {
      let free = 0;
      for (const { step, steps } of lead) {
        expect(step).toBeGreaterThanOrEqual(free);
        free = step + steps;
      }
      expect(free).toBeLessThanOrEqual(STEPS_PER_BAR);
    }
  });

  it('rests each long note on its chord', () => {
    for (const { chord, lead } of SONG) {
      for (const { pitch, steps } of lead.filter(({ steps }) => steps >= 7)) {
        expect(
          chord.map((note) => note % 12),
          `${pitch} of ${steps}`
        ).toContain(pitch % 12);
      }
    }
  });
});
