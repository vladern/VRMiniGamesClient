import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { getThree } from '../../../../../shared/aframe/three-global';
import { Equalizer } from '../../../../../shared/scenery/equalizer';
import { NightCity } from '../../../../../shared/scenery/night-city';
import { prefersReducedMotion } from '../../../../../../shared/utils/prefers-reduced-motion';
import type { TetrisState } from '../../domain/tetris.types';
import { BlockField } from './board/block-field';
import { EQUALIZERS, ROOFTOP } from './rooftop.constants';
import { WELL_Y, WELL_Z } from './tetris-scene.constants';

/** A longer pause between frames, such as a hidden tab, does not skip the animations. */
const MAX_FRAME_S = 0.1;

/** What moves in every frame of the scene, drawn with three.js: the cubes, the city and the lights of the music. */
export class BlocksStage {
  private readonly city = new NightCity(ROOFTOP);
  private field: BlockField | null = null;
  private equalizers: Equalizer[] = [];
  private lastMs: number | null = null;
  private timeS = 0;

  update(scene: AframeScene, state: TetrisState, glow: number, nowMs: number): void {
    const dt = Math.min(MAX_FRAME_S, Math.max(0, nowMs - (this.lastMs ?? nowMs)) / 1000);
    this.lastMs = nowMs;
    this.timeS += dt;
    if (!this.field) this.build(scene);
    this.city.update(scene, dt);
    this.field?.update(state, state.paused ? 0 : dt);
    for (const equalizer of this.equalizers) equalizer.update(this.timeS, glow);
  }

  dispose(): void {
    this.city.dispose();
    this.field?.dispose();
    for (const equalizer of this.equalizers) equalizer.dispose();
  }

  private build(scene: AframeScene): void {
    const three = getThree();
    const world: ThreeObject = (scene as AframeEntity).object3D;
    if (!three || !world) return;
    this.field = new BlockField(three, prefersReducedMotion());
    this.field.group.position.set(0, WELL_Y, WELL_Z);
    this.equalizers = EQUALIZERS.map(({ x, y, z, turn, width, height, bars }) => {
      const equalizer = new Equalizer(three, width, height, bars, x);
      equalizer.mesh.position.set(x, y, z);
      equalizer.mesh.rotation.y = turn;
      return equalizer;
    });
    world.add(this.field.group, ...this.equalizers.map(({ mesh }) => mesh));
  }
}
