import { joinBytes } from './join-bytes';

async function through(bytes: Uint8Array<ArrayBuffer>, by: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
}

/** Makes a map and the small copy of its frame take less, and loses nothing. Neighbours are alike, so only the difference is kept. */
export async function squeeze(map: Uint8Array<ArrayBuffer>, picture: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = new Uint8Array(map.length + picture.length);
  for (let i = 0; i < map.length; i++) bytes[i] = map[i] - (i > 0 ? map[i - 1] : 0);
  // Red, green, blue and opacity: each one is like that of the pixel before.
  for (let i = 0; i < picture.length; i++) bytes[map.length + i] = picture[i] - (i > 3 ? picture[i - 4] : 0);
  return through(bytes, new CompressionStream('deflate-raw'));
}

export async function unsqueeze(squeezed: Uint8Array<ArrayBuffer>, mapSize: number): Promise<[Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>]> {
  const bytes = joinBytes([await through(squeezed, new DecompressionStream('deflate-raw'))]);
  const map = bytes.slice(0, mapSize);
  const picture = bytes.slice(mapSize);
  for (let i = 1; i < map.length; i++) map[i] += map[i - 1];
  for (let i = 4; i < picture.length; i++) picture[i] += picture[i - 4];
  return [map, picture];
}
