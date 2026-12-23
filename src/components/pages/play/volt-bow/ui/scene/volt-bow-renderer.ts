import { ModelLibrary } from '../../../../../shared/aframe/model-library';
import { SceneReflections } from '../../../../../shared/aframe/scene-reflections';
import { TextPlate } from '../../../../../shared/aframe/text-plate';
import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { BlastField } from '../../../../../shared/effects/blast-field';
import type { VoltBowEvent } from '../../domain/volt-bow.types';
import { ArrowSwarm } from './bow/arrow-swarm';
import { BowRig } from './bow/bow-rig';
import { ScorePops } from './effects/score-pops';
import { MODELS, RAIDER_MODELS } from './models.constants';
import { AMBER, CYAN, PINK, PLASMA, RAIDER_COLOR, RED, YARD_ROOM } from './palette.constants';
import { GroundShadows } from './raiders/ground-shadows';
import type { Footstep } from './raiders/raider-legs.types';
import { CannonFire } from './raiders/cannon-fire';
import { RaiderCrowd } from './raiders/raider-crowd';
import { BowlFlame } from './yard/bowl-flame';
import { LitCoat } from './yard/lit-coat';
import { YardParts } from './yard/yard-parts';
import { YardProps } from './yard/yard-props';
import { YardStage } from './yard/yard-stage';
import type { VoltBowFrame } from './volt-bow-renderer.types';

const REFLECTION_POWER = 1.2;
/** Over the gate, turned to the player. */
const BOARD_AT = { x: 8, y: 1.05, z: -10.5 };

/** Draws the whole game with three.js. */
export class VoltBowRenderer {
  private readonly library = new ModelLibrary();
  private readonly reflections = new SceneReflections();
  private readonly group: ThreeObject;
  private readonly coat: LitCoat;
  private readonly stage: YardStage;
  private readonly parts: YardParts;
  private readonly props: YardProps;
  private readonly shadows: GroundShadows;
  private readonly crowd: RaiderCrowd;
  private readonly bow: BowRig;
  private readonly arrows: ArrowSwarm;
  private readonly flame: BowlFlame;
  private readonly cannons: CannonFire;
  private readonly blasts: BlastField;
  private readonly pops: ScorePops;
  private readonly board: TextPlate;
  private readonly hint: TextPlate;

  constructor(
    T: Three,
    private readonly scene: AframeScene
  ) {
    this.library.preload([MODELS.yard, MODELS.yardParts, MODELS.yardPlants, MODELS.bow, MODELS.arrow, MODELS.gong, ...Object.values(RAIDER_MODELS), MODELS.battery, MODELS.lantern]);
    this.coat = new LitCoat(T);
    this.stage = new YardStage(T, this.library, this.coat);
    this.parts = new YardParts(T, this.library, this.coat);
    this.props = new YardProps(T, this.library);
    this.shadows = new GroundShadows(T);
    this.crowd = new RaiderCrowd(T, this.library);
    this.bow = new BowRig(T, this.library);
    this.arrows = new ArrowSwarm(T, this.library);
    this.flame = new BowlFlame(T);
    this.cannons = new CannonFire(T);
    this.blasts = new BlastField(T);
    this.pops = new ScorePops(T);
    this.board = new TextPlate(T, 3.2, 0.56, 1024, 180);
    this.board.mesh.position.set(BOARD_AT.x, BOARD_AT.y, BOARD_AT.z);
    this.board.mesh.rotation.y = Math.atan2(-BOARD_AT.x, -BOARD_AT.z);
    this.hint = new TextPlate(T, 2.6, 0.36, 1200, 166);
    this.hint.mesh.position.set(0, 1.02, -3);
    this.hint.mesh.renderOrder = 6;
    this.group = new T.Group();
    const parts = [this.stage, this.parts, this.props, this.crowd, this.cannons, this.bow, this.arrows, this.blasts, this.pops].map(({ group }) => group);
    this.group.add(...parts, this.shadows.mesh, this.flame.mesh, this.board.mesh, this.hint.mesh);
    (scene as AframeEntity & { object3D: ThreeObject }).object3D.add(this.group);
  }

  /** Feet of the robots that met the ground in the last frame. */
  get footsteps(): readonly Footstep[] {
    return this.crowd.footsteps;
  }

  shout(raider: number): void {
    this.crowd.shout(raider);
  }

  react(events: readonly VoltBowEvent[]): void {
    this.crowd.react(events);
    for (const event of events) this.show(event);
  }

  draw({ state, hold, board, hint, dots, eye, nowS, dt }: VoltBowFrame): void {
    this.reflections.show(this.scene, YARD_ROOM, REFLECTION_POWER);
    this.stage.draw(nowS);
    this.parts.draw(state, dt, nowS);
    this.props.draw(state, dt, nowS);
    this.crowd.draw(state.raiders, dt);
    this.cannons.draw(state.raiders, dt);
    this.shadows.draw(state.raiders);
    this.bow.draw(hold, dt, nowS);
    this.arrows.draw(state, hold, dots, nowS);
    this.flame.draw(state.bowlS, dt);
    this.blasts.update(dt);
    this.pops.draw(eye, dt);
    this.board.write(board.lines, board.color);
    this.hint.mesh.visible = hint.length > 0;
    if (hint.length > 0) this.hint.write(hint, '#ffffff');
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const part of [this.coat, this.stage, this.parts, this.shadows, this.crowd, this.cannons, this.bow, this.arrows, this.flame, this.blasts, this.pops]) part.dispose();
    for (const plate of [this.board, this.hint]) {
      plate.mesh.geometry.dispose();
      plate.mesh.material.dispose();
      plate.dispose();
    }
    this.reflections.dispose();
    this.library.dispose();
  }

  private show({ type, at, points, raider, isEyeHit }: VoltBowEvent): void {
    if (type === 'shot') this.bow.shoot();
    if (type === 'gong') this.props.ring();
    if (!at) return;
    const { x, y, z } = at;
    const blast = (color: string, size: number, sparks?: number, chunks = 0): void => this.blasts.add({ x, y, z, color, size, sparks, chunks });
    switch (type) {
      case 'gong':
        return blast(AMBER, 0.7, 14);
      case 'hurt':
        return blast(isEyeHit ? RED : AMBER, 0.3, 10);
      case 'blocked':
        return blast(PINK, 0.25, 12);
      case 'ricochet':
        return blast('#ffd9a0', 0.14, 9);
      case 'ground':
        return blast('#8fa8d8', 0.1, 4);
      case 'raider-down':
        blast(RAIDER_COLOR[raider?.kind ?? 'grunt'], raider?.kind === 'brute' ? 1.3 : 0.75, 20, 7);
        return this.pops.add(isEyeHit ? `EYE +${points}` : `+${points}`, at, isEyeHit ? '#ffffff' : '#ffe08a');
      case 'blast':
        return blast(PLASMA, points ?? 2, 26, 9);
      case 'lantern-down':
        blast(PINK, 0.8, 22, 4);
        return this.pops.add('TRIPLE SHOT!', at, PINK);
      case 'gate-hit':
        this.parts.shake();
        return blast(CYAN, 0.22, 8);
      case 'cannon':
        this.cannons.shoot(at);
        return blast(PLASMA, 0.5, 14);
      case 'frozen':
        blast('#6fc4ff', 0.9, 24, 4);
        return this.pops.add('FROZEN!', at, '#9fdcff');
      case 'bridge-open':
        return blast(PINK, 0.4, 14);
      case 'block-drop':
        return blast(PINK, 0.4, 14);
      case 'block-land':
        return blast('#e8c9a8', 1.7, 24, 10);
      case 'charged':
        return blast(PLASMA, 0.2, 10);
    }
  }
}
