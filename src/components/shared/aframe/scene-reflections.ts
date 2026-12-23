import type { AframeEntity, AframeScene } from './aframe.types';
import { buildReflections } from './reflections';
import type { ReflectedRoom } from './reflections.types';
import { getThree } from './three-global';
import type { ThreeObject } from './three.types';

/** Lights every metal surface of an A-Frame scene with a reflected room. Call `show` each frame; it only works on changes. */
export class SceneReflections {
  private room: ReflectedRoom | null = null;
  private target: ThreeObject = null;

  show(scene: AframeScene, room: ReflectedRoom, intensity = 1): void {
    if (room === this.room) return;
    const three = getThree();
    const world: ThreeObject = (scene as AframeEntity).object3D;
    if (!three || !world || !scene.renderer) return;
    this.target?.dispose();
    this.target = buildReflections(three, scene.renderer, room);
    world.environment = this.target.texture;
    world.environmentIntensity = intensity;
    this.room = room;
  }

  dispose(): void {
    this.target?.dispose();
    this.target = null;
    this.room = null;
  }
}
