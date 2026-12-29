/** Copies a part of some data. As in `writeBuffer`, `from` and `size` count numbers in a list of them, and bytes in anything else. */
export function copyBytes(data: ArrayBuffer | ArrayBufferView, from = 0, size?: number): Uint8Array<ArrayBuffer> {
  const isView = ArrayBuffer.isView(data);
  const unit = isView && 'BYTES_PER_ELEMENT' in data ? (data.BYTES_PER_ELEMENT as number) : 1;
  const buffer = isView ? data.buffer : data;
  const start = (isView ? data.byteOffset : 0) + from * unit;
  const length = size === undefined ? data.byteLength - from * unit : size * unit;
  const copy = new Uint8Array(length);
  copy.set(new Uint8Array(buffer, start, length));
  return copy;
}
