import { describe, expect, it } from 'vitest';
import { runChoices } from './run-choices';

describe('runChoices', () => {
  it('first repeats what was being played', () => {
    expect(runChoices({ mode: 'arcade', sector: 0, status: 'gameover' })[0].mode).toBe('arcade');
    expect(runChoices({ mode: 'campaign', sector: 1, status: 'gameover' }).map(({ mode, sector }) => [mode, sector])).toEqual([
      ['campaign', 1],
      ['campaign', 0],
      ['arcade', 0],
    ]);
  });

  it('starts the campaign over once it is won', () => {
    expect(runChoices({ mode: 'campaign', sector: 2, status: 'victory' })[0].sector).toBe(0);
  });
});
