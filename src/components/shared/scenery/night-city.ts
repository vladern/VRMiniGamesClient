import { prefersReducedMotion } from '../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity, AframeScene } from '../aframe/aframe.types';
import { ModelLibrary } from '../aframe/model-library';
import { SceneReflections } from '../aframe/scene-reflections';
import { getThree } from '../aframe/three-global';
import type { Three, ThreeObject } from '../aframe/three.types';
import { mirrored } from './mirrored';
import type { NightCityPlan } from './night-city.types';
import { SceneryCoat } from './scenery-coat';
import { SKY_FRAGMENT, SKY_VERTEX } from './night-sky.constants';
import { SearchLights } from './search-lights';
import { SkyTraffic } from './sky-traffic';

const CITY = '/models/shared/city.glb';
const REFLECTION_POWER = 1.1;
const METAL_SHINE = 0.9;

/** A rooftop at night with the city around it and everything mirrored in its wet floor. Call `update` each frame. */
export class NightCity {
  private readonly library = new ModelLibrary();
  private readonly reflections = new SceneReflections();
  private readonly coat = new SceneryCoat();
  private readonly isStill = prefersReducedMotion();
  private group: ThreeObject = null;
  private sky: ThreeObject = null;
  private lights: SearchLights | null = null;
  private traffic: SkyTraffic | null = null;
  private readonly waiting: Set<string>;
  private timeS = 0;

  constructor(private readonly plan: NightCityPlan) {
    this.waiting = new Set([CITY, plan.stage]);
    this.library.preload([...this.waiting]);
  }

  update(scene: AframeScene, dt: number): void {
    const three = getThree();
    const world: ThreeObject = (scene as AframeEntity).object3D;
    if (!three || !world) return;
    this.timeS += dt;
    this.reflections.show(scene, this.plan.room, REFLECTION_POWER);
    if (scene.renderer) this.coat.reflect(three, scene.renderer, this.plan.room, METAL_SHINE);
    if (!this.group) this.build(three, world);
    for (const url of this.waiting) this.place(three, url);
    this.lights?.update(this.timeS);
    if (!this.isStill) this.traffic?.update(this.timeS);
  }

  dispose(): void {
    this.group?.removeFromParent();
    this.sky?.geometry.dispose();
    this.sky?.material.dispose();
    this.lights?.dispose();
    this.traffic?.dispose();
    this.reflections.dispose();
    this.coat.dispose();
    this.library.dispose();
  }

  private build(T: Three, world: ThreeObject): void {
    const { low, high, haze } = this.plan.sky;
    this.sky = new T.Mesh(
      new T.SphereGeometry(1, 32, 24),
      new T.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { low: { value: new T.Color(low) }, high: { value: new T.Color(high) }, haze: { value: new T.Color(haze) } },
        side: T.BackSide,
        depthWrite: false,
      })
    );
    this.sky.frustumCulled = false;
    this.lights = new SearchLights(T, this.plan.lights, this.isStill);
    this.traffic = new SkyTraffic(T);
    this.group = new T.Group();
    this.group.add(this.sky, this.lights.mesh, this.traffic.mesh);
    world.add(this.group);
  }

  private place(T: Three, url: string): void {
    const model = this.library.copy(url);
    if (!model) return;
    this.waiting.delete(url);
    const reflection = mirrored(model);
    this.coat.wear(T, model);
    this.coat.wear(T, reflection, true);
    this.group.add(model, reflection);
  }
}
