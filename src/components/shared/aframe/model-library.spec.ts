import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModelLibrary } from './model-library';

const usesMeshopt = (path: string): boolean => {
  const file = readFileSync(path);
  const { extensionsRequired = [] } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { extensionsRequired?: string[] };
  return extensionsRequired.includes('EXT_meshopt_compression');
};

afterEach(() => vi.unstubAllGlobals());

describe('ModelLibrary', () => {
  it('gives the loader a decoder before it reads a file, because packed models fail without one', async () => {
    const calls: string[] = [];
    class GLTFLoader {
      setMeshoptDecoder(decoder: { supported: boolean }): void {
        calls.push(`decoder ${decoder.supported}`);
      }
      async parseAsync(): Promise<unknown> {
        calls.push('parse');
        return { scene: { traverse: vi.fn(), clone: () => ({ traverse: vi.fn(), userData: {} }) } };
      }
    }
    vi.stubGlobal('THREE', { GLTFLoader });
    vi.stubGlobal('fetch', async () => new Response(new ArrayBuffer(4)));
    const library = new ModelLibrary();
    await library.preloadInTurn(['/models/volt-bow/yard.glb']);
    expect(calls).toEqual(['decoder true', 'parse']);
    expect(library.copy('/models/volt-bow/yard.glb')).not.toBeNull();
  });

  it.each(['ablast/arena', 'ablast/drone', 'pocket-ace/ship', 'volley/volley-table'])('%s is not packed: another loader reads it, without the decoder', (model) => {
    expect(usesMeshopt(`public/models/${model}.glb`)).toBe(false);
  });
});
