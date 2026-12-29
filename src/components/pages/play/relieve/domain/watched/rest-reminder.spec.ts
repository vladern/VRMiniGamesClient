import { describe, expect, it } from 'vitest';
import { restReminder } from './rest-reminder';

describe('restReminder', () => {
  it('says nothing in the first hour', () => expect(restReminder(3599)).toBe(''));
  it('recommends a rest after it', () => expect(restReminder(3600)).toContain('Rest your eyes'));
});
