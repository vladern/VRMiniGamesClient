import type { RoomFile, RoomHeader, StoredValues } from './room-file.types';

const KINDS = { int8: Int8Array, uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array } as const;

/** `room.bin`: the length of the header, the header as JSON, and the arrays one after another. */
export function readRoom(bytes: ArrayBuffer): RoomFile {
  const length = new DataView(bytes).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length))) as RoomHeader;
  return {
    header,
    read(name): StoredValues {
      const { type, start, length: count } = header.arrays[name];
      return new KINDS[type](bytes, 4 + length + start, count);
    },
  };
}
