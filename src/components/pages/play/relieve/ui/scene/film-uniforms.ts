import type { Texture } from 'three';
import type { FilmView } from './film-view.types';
import { THREE } from './three';

/** What every film shader needs to know of the picture. */
export class FilmUniforms {
  readonly image = { value: null as Texture | null };
  readonly depthMap = { value: null as Texture | null };
  readonly screenPlane = { value: 0 };
  readonly shift = { value: 0 };
  readonly leftPart = { value: new THREE.Vector4(1, 1, 0, 0) };
  readonly rightPart = { value: new THREE.Vector4(1, 1, 0, 0) };
  readonly captions = { value: null as Texture | null };
  readonly captionBox = { value: new THREE.Vector4() };
  readonly light = { value: 1 };

  set({ image, depthMap, parts, relief, screenPlane, captions, light }: FilmView): void {
    this.image.value = image;
    this.depthMap.value = depthMap;
    this.screenPlane.value = screenPlane;
    this.shift.value = depthMap ? relief / 2 : 0;
    // A film that is 3D already has its relief in the file: in 2D both eyes get the same view.
    const [left, right] = relief === 0 ? [parts[0], parts[0]] : relief < 0 ? [parts[1], parts[0]] : parts;
    this.leftPart.value.set(left.width, left.height, left.x, left.y);
    this.rightPart.value.set(right.width, right.height, right.x, right.y);
    this.captions.value = captions.texture;
    this.captionBox.value.set(...captions.box);
    this.light.value = light;
  }
}
