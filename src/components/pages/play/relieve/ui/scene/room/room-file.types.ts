export interface StoredArray {
  type: 'int8' | 'uint8' | 'int16' | 'uint16' | 'uint32' | 'float32';
  /** Bytes from the end of the header. */
  start: number;
  length: number;
}

export type StoredValues = Int8Array<ArrayBuffer> | Uint8Array<ArrayBuffer> | Int16Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> | Float32Array<ArrayBuffer>;

/** What `scripts/blender/build_relieve_room.py` writes at the start of `room.bin`. */
export interface RoomHeader {
  positionSteps: number;
  uvSteps: number;
  materials: string[];
  /** The light that 1 stands for: lamps, steps and white picture. */
  lightMost: [number, number, number];
  seats: number;
  arrays: Record<string, StoredArray>;
}

export interface RoomFile {
  header: RoomHeader;
  read(name: string): StoredValues;
}

export interface RoomData {
  file: RoomFile;
  light: ImageBitmap;
}
