import { describe, expect, it } from 'vitest';
import { isNamedPlayer } from './player';

describe('players', () => {
  it('tells named players from the default guest', () => {
    expect(isNamedPlayer('GuestPlayer')).toBe(false);
    expect(isNamedPlayer('  ')).toBe(false);
    expect(isNamedPlayer('NeonFox')).toBe(true);
  });
});
