import { ModelLibrary } from '../../../../../shared/aframe/model-library';
import { SceneReflections } from '../../../../../shared/aframe/scene-reflections';
import { TextPlate } from '../../../../../shared/aframe/text-plate';
import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { BlastField } from '../../../../../shared/effects/blast-field';
import { BARRIER_Z } from '../../domain/volt-bow.constants';
import type { Arrow, VoltBowEvent } from '../../domain/volt-bow.types';
import { ArrowSwarm } from './bow/arrow-swarm';
import { BowRig } from './bow/bow-rig';
import { ScorePops } from './effects/score-pops';
import { MODELS, RAIDER_MODELS } from './models.constants';
import { AMBER, CYAN, PINK, PLASMA, RAIDER_COLOR, RED, STREET_ROOM } from './palette.constants';
import { RaiderCrowd } from './raiders/raider-crowd';
import { Barrier } from './street/barrier';
import { BowlFlame } from './street/bowl-flame';
import { StreetProps } from './street/street-props';
import { StreetStage } from './street/street-stage';
import type { VoltBowFrame } from './volt-bow-renderer.types';

const REFLECTION_POWER = 1.2;

/** Draws the whole game with three.js. */
export class VoltBowRenderer {
  private readonly library = new ModelLibrary();
  private readonly reflections = new SceneReflections();
  private readonly group: ThreeObject;
  private readonly stage: StreetStage;
  private readonly props: StreetProps;
  private readonly crowd: RaiderCrowd;
  private readonly bow: BowRig;
  private readonly arrows: ArrowSwarm;
  private readonly barrier: Barrier;
  private readonly flame: BowlFlame;
  private readonly blasts: BlastField;
  private readonly pops: ScorePops;
  private readonly board: TextPlate;
  private readonly hint: TextPlate;
  /** Arrows that already went through the barrier. */
  private readonly crossed = new Set<number>();

  constructor(
    T: Three,
    private readonly scene: AframeScene
  ) {
    this.library.preload([MODELS.street, MODELS.bow, MODELS.arrow, MODELS.gong, ...Object.values(RAIDER_MODELS), MODELS.battery, MODELS.lantern, MODELS.city]);
    this.stage = new StreetStage(T, this.library);
    this.props = new StreetProps(T, this.library);
    this.crowd = new RaiderCrowd(T, this.library);
    this.bow = new BowRig(T, this.library);
    this.arrows = new ArrowSwarm(T, this.library);
    this.barrier = new Barrier(T);
    this.flame = new BowlFlame(T);
    this.blasts = new BlastField(T);
    this.pops = new ScorePops(T);
    this.board = new TextPlate(T, 3.2, 0.56, 1024, 180);
    this.board.mesh.position.set(0, 3.5, BARRIER_Z + 0.09);
    this.hint = new TextPlate(T, 2.6, 0.36, 1200, 166);
    this.hint.mesh.position.set(0, 1.02, -3);
    this.hint.mesh.renderOrder = 6;
    this.group = new T.Group();
    const parts = [this.stage, this.props, this.crowd, this.bow, this.arrows, this.blasts, this.pops].map(({ group }) => group);
    this.group.add(...parts, this.barrier.mesh, this.flame.mesh, this.board.mesh, this.hint.mesh);
    (scene as AframeEntity & { object3D: ThreeObject }).object3D.add(this.group);
  }

  react(events: readonly VoltBowEvent[]): void {
    this.crowd.react(events);
    for (const event of events) this.show(event);
  }

  draw({ state, hold, board, hint, dots, eye, nowS, dt }: VoltBowFrame): void {
    this.reflections.show(this.scene, STREET_ROOM, REFLECTION_POWER);
    this.stage.draw(this.scene.renderer, nowS);
    this.props.draw(state, dt, nowS);
    this.crowd.draw(state.raiders, dt);
    this.bow.draw(hold, dt, nowS);
    this.arrows.draw(state, hold, dots, nowS);
    this.crossBarrier(state.arrows);
    this.barrier.draw(state.barrier, dt);
    this.flame.draw(state.bowlS, dt);
    this.blasts.update(dt);
    this.pops.draw(eye, dt);
    this.board.write(board.lines, board.color);
    this.hint.mesh.visible = hint.length > 0;
    if (hint.length > 0) this.hint.write(hint, '#ffffff');
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const part of [this.stage, this.crowd, this.bow, this.arrows, this.barrier, this.flame, this.blasts, this.pops]) part.dispose();
    for (const plate of [this.board, this.hint]) {
      plate.mesh.geometry.dispose();
      plate.mesh.material.dispose();
      plate.dispose();
    }
    this.reflections.dispose();
    this.library.dispose();
  }

  private show({ type, at, points, raider, isHeadshot }: VoltBowEvent): void {
    if (type === 'shot') this.bow.shoot();
    if (type === 'gong') this.props.ring();
    if (!at) return;
    const { x, y, z } = at;
    const blast = (color: string, size: number, sparks?: number, chunks = 0): void => this.blasts.add({ x, y, z, color, size, sparks, chunks });
    switch (type) {
      case 'gong':
        return blast(AMBER, 0.7, 14);
      case 'hurt':
        return blast(isHeadshot ? RED : AMBER, 0.3, 10);
      case 'blocked':
        return blast(PINK, 0.25, 12);
      case 'ricochet':
        return blast('#ffd9a0', 0.14, 9);
      case 'ground':
        return blast('#8fa8d8', 0.1, 4);
      case 'raider-down':
        blast(RAIDER_COLOR[raider?.kind ?? 'gacha'], raider?.kind === 'brute' ? 1.3 : 0.75, 20, 7);
        return this.pops.add(isHeadshot ? `HEAD +${points}` : `+${points}`, at, isHeadshot ? '#ffffff' : '#ffe08a');
      case 'blast':
        return blast(PLASMA, points ?? 2, 26, 9);
      case 'lantern-down':
        blast(PINK, 0.8, 22, 4);
        return this.pops.add('TRIPLE SHOT!', at, PINK);
      case 'barrier-hit':
        this.barrier.ripple(x, y, 1);
        return blast(CYAN, 0.22, 8);
      case 'charged':
        return blast(PLASMA, 0.2, 10);
    }
  }

  private crossBarrier(arrows: readonly Arrow[]): void {
    if (arrows.length === 0) this.crossed.clear();
    for (const { id, pos } of arrows) {
      if (pos.z > BARRIER_Z || this.crossed.has(id)) continue;
      this.crossed.add(id);
      this.barrier.ripple(pos.x, pos.y, 0.5);
    }
  }
}
