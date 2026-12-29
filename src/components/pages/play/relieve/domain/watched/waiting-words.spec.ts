import { describe, expect, it } from 'vitest';
import { waitingWords } from './waiting-words';

describe('waitingWords', () => {
  it('asks for patience at first', () => expect(waitingWords(3)).toContain('One moment'));
  it('says what to do when it takes too long', () => expect(waitingWords(20)).toContain('Check the connection'));
});
