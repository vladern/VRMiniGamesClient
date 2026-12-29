import { describe, expect, it } from 'vitest';
import { ParcelJoiner } from './parcel-joiner';
import { cutParcel, packParcel } from './parcels';
import { squeeze, unsqueeze } from './squeeze';

const bytes = (length: number, of: (i: number) => number): Uint8Array<ArrayBuffer> => Uint8Array.from({ length }, (_, i) => of(i));

describe('parcels', () => {
  it('arrive as they left, whatever their size', () => {
    const joiner = new ParcelJoiner();
    for (const size of [0, 1, 99, 100, 101, 1000]) {
      const body = bytes(size, (i) => i * 7);
      const pieces = [...cutParcel(packParcel({ header: { kind: 'piece', film: 3 }, body }), 100)];
      const parcels = pieces.map((piece) => joiner.add(piece));
      expect(parcels.slice(0, -1).every((parcel) => parcel === null)).toBe(true);
      expect(parcels.at(-1)?.header).toEqual({ kind: 'piece', film: 3 });
      expect([...parcels.at(-1)!.body]).toEqual([...body]);
    }
  });

  it('take much less space with a map in them, and lose nothing', async () => {
    const map = bytes(336 * 196, (i) => Math.round(120 + 100 * Math.sin((i % 336) / 60)));
    const picture = bytes(160 * 90 * 4, (i) => (i % 4 === 3 ? 255 : (i >> 6) + (i % 4) * 9));
    const squeezed = await squeeze(map, picture);
    expect(squeezed.length).toBeLessThan((map.length + picture.length) / 10);
    const [sameMap, samePicture] = await unsqueeze(squeezed, map.length);
    expect(sameMap).toEqual(map);
    expect(samePicture).toEqual(picture);
  });
});
