import type { Parcel, ParcelHeader } from './together.types';

const LENGTH_BYTES = 4;

/** The header, with its length first, and the body after it. */
export function packParcel({ header, body }: Parcel): Uint8Array<ArrayBuffer> {
  const words = new TextEncoder().encode(JSON.stringify(header));
  const packed = new Uint8Array(LENGTH_BYTES + words.length + body.length);
  new DataView(packed.buffer).setUint32(0, words.length);
  packed.set(words, LENGTH_BYTES);
  packed.set(body, LENGTH_BYTES + words.length);
  return packed;
}

export function unpackParcel(packed: Uint8Array<ArrayBuffer>): Parcel {
  const length = new DataView(packed.buffer, packed.byteOffset).getUint32(0);
  const start = LENGTH_BYTES + length;
  return { header: JSON.parse(new TextDecoder().decode(packed.subarray(LENGTH_BYTES, start))) as ParcelHeader, body: packed.subarray(start) };
}

/** Cuts a parcel in pieces the connection can take. The first byte of each tells if it is the last. */
export function* cutParcel(packed: Uint8Array<ArrayBuffer>, most: number): Generator<Uint8Array<ArrayBuffer>> {
  for (let start = 0; start < packed.length; start += most) {
    const part = packed.subarray(start, start + most);
    const piece = new Uint8Array(part.length + 1);
    piece[0] = start + most >= packed.length ? 1 : 0;
    piece.set(part, 1);
    yield piece;
  }
}
