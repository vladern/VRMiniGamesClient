import { describe, expect, it } from 'vitest';
import type { PersonName } from './company.types';
import { PEOPLE, personFor } from './people';

describe('personFor', () => {
  it('is who they chose', () => {
    expect(personFor('wolf', 0)).toBe('wolf');
  });

  it('is somebody different for each of the four places while nobody chooses', () => {
    expect(new Set([0, 1, 2, 3].map((id) => personFor(null, id))).size).toBe(4);
  });

  it('is somebody known when the other side has a newer or an older version', () => {
    expect(personFor('dragon' as PersonName, 7)).toBe(PEOPLE[1].name);
    expect(personFor(undefined, 2)).toBe(PEOPLE[2].name);
  });
});
