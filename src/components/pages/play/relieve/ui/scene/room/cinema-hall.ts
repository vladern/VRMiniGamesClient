import type { BufferAttribute, BufferGeometry, DataTexture, InstancedBufferGeometry, Mesh, RawShaderMaterial, Texture, WebGLArrayRenderTarget, WebGLRenderer } from 'three';
import type { ScreenShape } from '../../../domain/room/screen-shape.types';
import type { SeatPlace } from '../../../domain/room/seat.types';
import { THREE } from '../three';
import { drawSurfaces } from './draw-surfaces';
import type { RoomData, RoomFile } from './room-file.types';
import { ROOM_MATERIALS } from './room-materials';
import { ROOM_FRAGMENT, ROOM_VERTEX } from './room-shader';

const EXPOSURE = '6.0';
/** Metres. The seats beyond have fewer faces. */
const NEAR = 3.4;
/** The light was baked with this picture. */
const BAKED_PICTURE = 10 * 5.4;

/** The cinema of `build_relieve_room.py`, with the light of its lamps and of the film. */
export class CinemaHall {
  readonly group = new THREE.Group();
  private readonly surfaces: WebGLArrayRenderTarget;
  private readonly lightMap: Texture;
  private readonly textures: Texture[] = [];
  private readonly materials: RawShaderMaterial[] = [];
  private readonly seats: { mesh: Mesh<InstancedBufferGeometry>; isNear: boolean }[] = [];
  private readonly places: Float32Array;
  private readonly shared;
  private pictureArea = 1;

  constructor(renderer: WebGLRenderer, { file, light }: RoomData, screenLight: Texture) {
    const { header } = file;
    this.surfaces = drawSurfaces(renderer);
    this.lightMap = new THREE.Texture(light);
    this.lightMap.minFilter = THREE.LinearMipmapLinearFilter;
    this.lightMap.needsUpdate = true;
    this.textures.push(this.lightMap);
    const looks = header.materials.map((name) => ROOM_MATERIALS[name]);
    this.shared = {
      positionSteps: { value: header.positionSteps },
      uvSteps: { value: header.uvSteps },
      surfaces: { value: this.surfaces.texture },
      screenLight: { value: screenLight },
      lightMost: { value: new THREE.Vector3(...header.lightMost) },
      levels: { value: new THREE.Vector3(1, 1, 1) },
      screenCenter: { value: new THREE.Vector3() },
      screenSize: { value: new THREE.Vector2(1, 1) },
      fade: { value: 1 },
      tints: { value: looks.map(({ tint, metal }) => new THREE.Vector4(...tint, metal)) },
      looks: { value: looks.map(({ repeat, bump, roughness }) => new THREE.Vector4(...repeat, bump, roughness)) },
      layers: { value: looks.map(({ layer }) => layer) },
    };
    this.places = file.read('seatPlaces') as Float32Array;

    const walls = this.geometry(file, 'hall', new THREE.BufferGeometry());
    walls.setAttribute('lightUv', new THREE.BufferAttribute(file.read('hallLightUv'), 2, true));
    this.group.add(new THREE.Mesh(walls, this.material(looks.length, { lightMap: { value: this.lightMap } })));
    for (const name of ['near', 'far']) {
      const geometry = this.geometry(file, name, new THREE.InstancedBufferGeometry());
      geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(header.seats * 4), 4));
      geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(header.seats), 1));
      const mesh = new THREE.Mesh(geometry, this.material(looks.length, { seatLight: { value: this.seatLight(file, name) } }, { SEATS: '' }));
      mesh.frustumCulled = false;
      this.seats.push({ mesh, isNear: name === 'near' });
      this.group.add(mesh);
    }
  }

  /** The seats around the viewer are the ones with all their detail. */
  setSeat({ x, z }: SeatPlace): void {
    const count = this.places.length / 4;
    for (const { mesh, isNear } of this.seats) {
      const { geometry } = mesh;
      const place = geometry.getAttribute('place') as BufferAttribute;
      const seat = geometry.getAttribute('seat') as BufferAttribute;
      let used = 0;
      for (let i = 0; i < count; i++) {
        const values = this.places.subarray(i * 4, i * 4 + 4);
        if (Math.hypot(values[0] - x, values[2] - z) < NEAR !== isNear) continue;
        place.set(values, used * 4);
        seat.setX(used++, i);
      }
      geometry.instanceCount = used;
      place.needsUpdate = true;
      seat.needsUpdate = true;
    }
  }

  setScreen({ width, height, centerY, z }: ScreenShape): void {
    this.shared.screenCenter.value.set(0, centerY, z + 0.2);
    this.shared.screenSize.value.set(width, height);
    this.pictureArea = (width * height) / BAKED_PICTURE;
  }

  /** From 0 to 1, how bright the lamps are, and how much is left of everything while it fades. */
  setLight(lamps: number, fade: number): void {
    // The step lights stay on during the film, dimmer.
    this.shared.levels.value.set(lamps, 0.06 + 0.94 * lamps, this.pictureArea);
    this.shared.fade.value = fade;
  }

  dispose(): void {
    this.surfaces.dispose();
    for (const texture of this.textures) texture.dispose();
    for (const material of this.materials) material.dispose();
    for (const mesh of this.group.children as Mesh[]) mesh.geometry.dispose();
  }

  private geometry<T extends BufferGeometry>(file: RoomFile, name: string, geometry: T): T {
    geometry.setAttribute('position', new THREE.BufferAttribute(file.read(`${name}Position`), 4));
    geometry.setAttribute('normal', new THREE.BufferAttribute(file.read(`${name}Normal`), 4));
    geometry.setAttribute('uv', new THREE.BufferAttribute(file.read(`${name}Uv`), 2));
    geometry.setIndex(new THREE.BufferAttribute(file.read(`${name}Index`), 1));
    // The positions are stored in steps, which three.js would take for metres.
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 7), 20);
    return geometry;
  }

  private material(materials: number, own: object, defines: Record<string, string> = {}): RawShaderMaterial {
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: ROOM_VERTEX,
      fragmentShader: ROOM_FRAGMENT,
      defines: { MATERIALS: materials, EXPOSURE, ...defines },
      uniforms: { ...this.shared, ...own },
      side: THREE.DoubleSide,
    });
    this.materials.push(material);
    return material;
  }

  private seatLight(file: RoomFile, name: string): DataTexture {
    const { seats } = file.header;
    const values = file.read(`${name}Light`) as Uint8Array<ArrayBuffer>;
    const texture = new THREE.DataTexture(values, values.length / 4 / seats, seats);
    texture.needsUpdate = true;
    this.textures.push(texture);
    return texture;
  }
}
