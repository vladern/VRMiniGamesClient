import { readRoom } from './read-room';
import type { RoomData } from './room-file.types';

const FOLDER = '/relieve/';

const get = async (name: string): Promise<Response> => {
  const response = await fetch(FOLDER + name);
  if (!response.ok) throw new Error(`The cinema could not be loaded (${response.status})`);
  return response;
};

let loading: Promise<RoomData> | null = null;

/** Gets the cinema once. Asking for it early saves the wait at the door. */
export function loadRoom(): Promise<RoomData> {
  loading ??= Promise.all([get('room.bin').then((response) => response.arrayBuffer()), get('room-light.webp').then((response) => response.blob())])
    .then(async ([bytes, picture]) => ({
      file: readRoom(bytes),
      light: await createImageBitmap(picture, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
    }))
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}
