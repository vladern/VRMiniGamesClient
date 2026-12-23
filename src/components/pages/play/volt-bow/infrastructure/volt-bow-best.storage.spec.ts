import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../domain/ports/volt-bow-best.port';
import { VoltBowBestStorage } from './volt-bow-best.storage';

describe('VoltBowBestStorage', () => {
  function storageWith(text: string | null): KeyValueStorage {
    let saved = text;
    return { get: () => saved, set: (_key, value) => void (saved = value) };
  }

  it('remembers the best run', () => {
    const storage = storageWith(null);
    const best = new VoltBowBestStorage(storage);
    expect(best.load()).toBeNull();
    best.save({ score: 900, wave: 7 });
    expect(new VoltBowBestStorage(storage).load()).toEqual({ score: 900, wave: 7 });
  });

  it('ignores what it cannot read', () => {
    expect(new VoltBowBestStorage(storageWith('{oops')).load()).toBeNull();
    expect(new VoltBowBestStorage(storageWith('null')).load()).toBeNull();
  });
});
