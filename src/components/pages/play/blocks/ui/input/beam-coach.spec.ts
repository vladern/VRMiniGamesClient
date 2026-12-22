import { describe, expect, it } from 'vitest';
import { BeamCoach } from './beam-coach';

describe('BeamCoach', () => {
  it('teaches to grab, carry and slam, and then stays quiet', () => {
    const coach = new BeamCoach();
    expect(coach.hint).toContain('trigger');
    coach.watch({ event: 'none', column: null }, false);
    expect(coach.hint).toContain('trigger');
    coach.watch({ event: 'grab', column: 4 }, false);
    expect(coach.hint).toContain('carry');
    coach.watch({ event: 'none', column: 5 }, true);
    expect(coach.hint).toContain('Flick');
    coach.watch({ event: 'slam', column: 5 }, false);
    expect(coach.hint).toBe('');
  });
});
