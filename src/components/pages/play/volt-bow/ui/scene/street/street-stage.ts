import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { SKY_FRAGMENT, SKY_VERTEX } from '../../../../../../shared/scenery/night-sky.constants';
import { SceneryCoat } from '../../../../../../shared/scenery/scenery-coat';
import { SearchLights } from '../../../../../../shared/scenery/search-lights';
import { SkyTraffic } from '../../../../../../shared/scenery/sky-traffic';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import { PORTAL_Z, STREET_Y } from '../../../domain/volt-bow.constants';
import { MODELS } from '../models.constants';
import { MIST_FRAGMENT, MIST_VERTEX } from './mist-shader.constants';
import { BEAMS, MIST, SKY, STREET_ROOM } from '../palette.constants';

/** Just under the lowest part of the street that can be seen. */
const MIST_Y = -6.4;
const MIST_R = 130;
const METAL_SHINE = 0.9;
/** The lamps are warm; this keeps the asphalt cold, like the rest of the night. */
const GROUND_TINT = '#8590d8';

/** What doesn't take part in the game: the sky, the city, the street and the mist under them. */
export class StreetStage {
  readonly group: ThreeObject;
  private readonly coat = new SceneryCoat();
  private readonly isStill = prefersReducedMotion();
  private readonly waiting = new Set<string>([MODELS.street, MODELS.city]);
  private readonly sky: ThreeObject;
  private readonly mist: ThreeObject;
  private readonly tunnel: ThreeObject;
  private readonly mistLook: Record<string, { value: ThreeObject }>;
  private readonly lights: SearchLights;
  private readonly traffic: SkyTraffic;

  constructor(
    private readonly T: Three,
    private readonly library: ModelLibrary
  ) {
    const uniforms = { low: { value: new T.Color(SKY.low) }, high: { value: new T.Color(SKY.high) }, haze: { value: new T.Color(SKY.haze) } };
    this.sky = new T.Mesh(
      new T.SphereGeometry(1, 32, 24),
      new T.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms, side: T.BackSide, depthWrite: false })
    );
    this.sky.frustumCulled = false;
    this.mistLook = { time: { value: 0 }, low: { value: new T.Color(MIST.low) }, high: { value: new T.Color(MIST.high) } };
    // In small pieces: some renderers draw triangles that start under the eye and end far away in front of everything.
    this.mist = new T.Mesh(new T.RingGeometry(1, MIST_R, 40, 14).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, uniforms: this.mistLook }));
    this.mist.position.y = MIST_Y;
    this.tunnel = new T.Mesh(new T.PlaneGeometry(6.4, 4), new T.MeshBasicMaterial({ color: '#050409' }));
    this.tunnel.position.set(0, STREET_Y + 2, PORTAL_Z - 1);
    this.lights = new SearchLights(T, BEAMS, this.isStill);
    this.traffic = new SkyTraffic(T);
    this.group = new T.Group();
    this.group.add(this.sky, this.mist, this.tunnel, this.lights.mesh, this.traffic.mesh);
  }

  draw(webgl: ThreeObject, nowS: number): void {
    this.coat.reflect(this.T, webgl, STREET_ROOM, METAL_SHINE);
    for (const url of this.waiting) {
      const model = this.library.copy(url);
      if (!model) continue;
      this.waiting.delete(url);
      this.coat.wear(this.T, model);
      model.traverse((node: ThreeObject) => {
        if (node.isMesh && node.material.name.startsWith('ground')) node.material.color.set(GROUND_TINT);
      });
      this.group.add(model);
    }
    this.lights.update(nowS);
    if (this.isStill) return;
    this.mistLook['time'].value = nowS;
    this.traffic.update(nowS);
  }

  dispose(): void {
    for (const mesh of [this.sky, this.mist, this.tunnel]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.lights.dispose();
    this.traffic.dispose();
    this.coat.dispose();
  }
}
