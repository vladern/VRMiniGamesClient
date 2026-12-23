import { roomOfLights } from '../aframe/reflections';
import type { ReflectedRoom } from '../aframe/reflections.types';
import type { Three, ThreeObject } from '../aframe/three.types';
import { BOUNCE_VERTEX, CORNER_BOUNCE_VERTEX, DIM_METAL_FRAGMENT, METAL_FRAGMENT, WET_FRAGMENT } from './coat-shader.constants';

/** So few pixels that the lights of the room come out soft, as on worn metal. */
const MIRROR_PX = 16;
/** The half transparent floor goes after what it reflects (-1) and before any glass or panel (0), wherever they stand. */
const FLOOR_ORDER = -0.5;
/** The far windows are dimmer and bluer than the neon of the roof. */
const FRONTS_TINT = '#c0c8ee';

/**
 * Cheap materials for the scenery, which fills the view: one texture and one small reflection for each pixel instead of
 * the physical material of the .glb, that costs several times more on a headset. The names of the materials decide:
 * `neon` and `fronts` shine on their own, `glass` is flat, `roofs` are dark, `floor` is wet and the rest is metal.
 */
export class SceneryCoat {
  private readonly mirror: { value: ThreeObject } = { value: null };
  private readonly shine = { value: 1 };
  private readonly made: ThreeObject[] = [];
  private target: ThreeObject = null;
  private webgl: ThreeObject = null;
  private room: ReflectedRoom | null = null;

  /** What the metal mirrors. It only works when the room changes. */
  reflect(T: Three, webgl: ThreeObject, room: ReflectedRoom, shine: number): void {
    if (room === this.room) return;
    this.room = room;
    this.webgl = webgl;
    this.shine.value = shine;
    this.target ??= new T.WebGLCubeRenderTarget(MIRROR_PX, { type: T.HalfFloatType });
    const { scene, free } = roomOfLights(T, room);
    new T.CubeCamera(0.1, 50, this.target).update(webgl, scene);
    free();
    this.mirror.value = this.target.texture;
  }

  /** Changes the materials of a model; its physical ones are freed. `isDim`: dark places and reflections, that don't need the lamps of the scene. */
  wear(T: Three, model: ThreeObject, isDim = false): void {
    const swaps = new Map<ThreeObject, ThreeObject>();
    model.traverse((node: ThreeObject) => {
      if (!node.isMesh) return;
      const old = node.material;
      if (!swaps.has(old)) {
        swaps.set(old, this.paint(T, old, isDim));
        old.dispose();
      }
      node.material = swaps.get(old);
      if (old.name.startsWith('floor')) node.renderOrder = FLOOR_ORDER;
    });
    this.made.push(...swaps.values());
  }

  dispose(): void {
    // A-Frame closes its renderer before the page is destroyed, and three.js throws when it frees a cube target that
    // the renderer has already forgotten. That error would stop Angular halfway to the next page.
    if (this.target && this.webgl.properties.has(this.target)) this.target.dispose();
    this.target = null;
    for (const material of this.made) material.dispose();
  }

  private paint(T: Three, old: ThreeObject, isDim: boolean): ThreeObject {
    const { name, map, color, vertexColors, transparent, opacity } = old;
    const look = { name, map, color, vertexColors, transparent, opacity, depthWrite: !transparent };
    if (name.startsWith('neon')) return new T.MeshBasicMaterial(look);
    if (name.startsWith('fronts')) return new T.MeshBasicMaterial({ ...look, color: FRONTS_TINT });
    if (name.startsWith('glass') || name.startsWith('roofs')) return new T.MeshBasicMaterial(look);
    if (isDim) return this.reflective(new T.MeshBasicMaterial(look), DIM_METAL_FRAGMENT, CORNER_BOUNCE_VERTEX);
    return this.reflective(new T.MeshLambertMaterial(look), name.startsWith('floor') ? WET_FRAGMENT : METAL_FRAGMENT);
  }

  private reflective(material: ThreeObject, fragment: string, vertex = BOUNCE_VERTEX): ThreeObject {
    material.onBeforeCompile = (shader: ThreeObject) => {
      shader.uniforms.mirror = this.mirror;
      shader.uniforms.shine = this.shine;
      shader.vertexShader = `varying vec3 vBounce;\nuniform samplerCube mirror;\n${shader.vertexShader.replace('#include <project_vertex>', vertex)}`;
      shader.fragmentShader = `varying vec3 vBounce;\nuniform samplerCube mirror;\nuniform float shine;\n${shader.fragmentShader.replace('#include <envmap_fragment>', fragment)}`;
    };
    material.customProgramCacheKey = () => fragment;
    return material;
  }
}
