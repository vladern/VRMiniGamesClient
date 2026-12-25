import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  type OnDestroy,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import { controllerGamepad } from '../../../../../shared/aframe/controller-gamepad';
import { fullscreenStage } from '../../../../../shared/aframe/fullscreen-stage';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { isXrPresenting } from '../../../../../shared/aframe/xr-presenting';
import { STANDS } from '../../domain/coop/stands.constants';
import type { Ears } from '../../domain/ports/volt-bow-audio.port';
import type { Vec3, VoltBowEvent } from '../../domain/volt-bow.types';
import type { HandPoses, Side } from '../input/bow-hold.types';
import { BowPointerDirective } from '../input/bow-pointer.directive';
import { handPose } from '../input/hand-poses';
import type { FireworkEvent } from '../scene/effects/firework-show.types';
import type { Footstep } from '../scene/raiders/raider-legs.types';
import type { FireBurst } from '../scene/yard/siege-fire.types';
import { VoltBowRenderer } from '../scene/volt-bow-renderer';
import type { VoltBowFrame } from '../scene/volt-bow-renderer.types';
import { BOW_AT, DRAW_SIDE_M, FOV, PITCH, TO_GATE, TO_SKY, TURN } from './flat-view.constants';
import type { FlatAim, FlatShow } from './flat-view.types';

/** The corner of the wall, the yard and whatever happens there; and the controllers or the pointer. */
@Component({
  selector: 'vrmg-volt-bow-scene',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volt-bow-scene.component.html',
  styleUrl: './volt-bow-scene.component.scss',
  hostDirectives: [{ directive: BowPointerDirective, outputs: ['draw: drawBow', 'loose', 'cancel', 'charge'] }],
})
export class VoltBowSceneComponent implements OnDestroy {
  readonly press = output<Side>();
  readonly release = output<Side>();
  readonly swap = output<Side>();
  readonly pause = output<void>();
  readonly vrChange = output<void>();

  /** Only while a headset is presenting. */
  readonly inVr = signal(false);
  /** In the headset, or with the game filling a flat screen. */
  readonly isImmersed = signal(false);
  private readonly sceneRef = viewChild.required<ElementRef<AframeScene>>('scene');
  private readonly rigRef = viewChild.required<ElementRef<AframeEntity>>('rig');
  private readonly cameraRef = viewChild.required<ElementRef<AframeEntity>>('camera');
  private readonly leftRef = viewChild.required<ElementRef<AframeEntity>>('left');
  private readonly rightRef = viewChild.required<ElementRef<AframeEntity>>('right');
  private renderer: VoltBowRenderer | null = null;
  /** Where the player aims on a flat screen. */
  readonly steering = inject(BowPointerDirective).steering;

  get scene(): AframeScene {
    return this.sceneRef().nativeElement;
  }

  ngOnDestroy(): void {
    this.renderer?.dispose();
  }

  draw(frame: Omit<VoltBowFrame, 'eye'>): void {
    const rig: ThreeObject = this.rigRef().nativeElement.object3D;
    if (rig) rig.position.x = STANDS[frame.seat].x;
    const three = getThree();
    const webgl = this.scene.renderer;
    if (!this.renderer && three && webgl && (this.scene as AframeEntity).object3D) {
      this.renderer = new VoltBowRenderer(three, this.scene);
      fullscreenStage(this.scene, this.scene.closest<HTMLElement>('.stage-card'));
    }
    this.renderer?.draw({ ...frame, eye: this.eye() });
  }

  react(events: readonly VoltBowEvent[]): void {
    this.renderer?.react(events);
  }

  bangs(): readonly (FireworkEvent | FireBurst)[] {
    return this.renderer?.bangs ?? [];
  }

  footsteps(): readonly Footstep[] {
    return this.renderer?.footsteps ?? [];
  }

  shout(raider: number): void {
    this.renderer?.shout(raider);
  }

  hands(): HandPoses {
    return { left: handPose(this.leftRef().nativeElement), right: handPose(this.rightRef().nativeElement) };
  }

  /** Flat screen: looks a little towards the point it aims at, and closer while the bow is drawn. */
  flatAim(pull: number, dt: number, show: FlatShow | null): FlatAim | null {
    const three = getThree();
    const rig: ThreeObject = this.rigRef().nativeElement.object3D;
    const camera: ThreeObject = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (!three || !rig || !camera) return null;
    this.steering.step(dt);
    const { spot } = this.steering;
    const k = 1 - Math.exp(-dt * 7);
    rig.rotation.y += (-spot.x * TURN.y + (show === 'gate' ? TO_GATE : 0) - rig.rotation.y) * k;
    this.tilt(PITCH + spot.y * TURN.x + (show === 'sky' ? TO_SKY : 0), k);
    const isTall = camera.aspect < 1;
    camera.fov = (isTall ? FOV.tall : FOV.wide) - FOV.zoom * pull;
    camera.updateProjectionMatrix();
    camera.updateWorldMatrix(true, false);
    const raycaster = new three.Raycaster();
    raycaster.setFromCamera(spot, camera);
    const { origin, direction } = raycaster.ray;
    const at = new three.Vector3(isTall ? BOW_AT.x * 0.5 : BOW_AT.x, BOW_AT.y, BOW_AT.z).applyMatrix4(camera.matrixWorld);
    return {
      eye: { x: origin.x, y: origin.y, z: origin.z },
      ray: { x: direction.x, y: direction.y, z: direction.z },
      rest: { x: at.x, y: at.y, z: at.z },
    };
  }

  pulse(side: Side, intensity: number, durationMs: number): void {
    if (!this.inVr()) return;
    const entity = (side === 'left' ? this.leftRef() : this.rightRef()).nativeElement;
    // A-Frame keeps the connected controller in this component, not in meta-touch-controls.
    const gamepad = controllerGamepad(entity, 'tracked-controls');
    try {
      void gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, intensity), durationMs);
    } catch {
      // Haptics are optional; some runtimes reject pulses while the page is not focused.
    }
  }

  /** Without a headset, the same button of A-Frame fills the screen: the pointer still holds the bow. */
  protected onVrChange(isImmersed: boolean): void {
    const inVr = isImmersed && isXrPresenting(this.scene);
    this.isImmersed.set(isImmersed);
    this.inVr.set(inVr);
    const rig = this.rigRef().nativeElement.object3D;
    rig?.rotation.set(0, 0, 0);
    if (inVr) this.tilt(0, 1);
    this.vrChange.emit();
  }

  /** The camera itself, not the rig: the player's eyes stay at the same height. */
  private tilt(to: number, k: number): void {
    const camera: ThreeObject = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (camera) camera.rotation.x += (to - camera.rotation.x) * k;
  }

  /** Where the player looks from: the middle of both eyes, or the side of the one that aims. */
  eye(side?: Side): Vec3 {
    const three = getThree();
    const camera: ThreeObject = this.cameraRef().nativeElement.object3D;
    if (!three || !camera) return { x: 0, y: 1.6, z: 0 };
    camera.updateWorldMatrix(true, false);
    const { x, y, z } = new three.Vector3(side ? (side === 'left' ? -DRAW_SIDE_M : DRAW_SIDE_M) : 0, 0, 0).applyMatrix4(camera.matrixWorld);
    return { x, y, z };
  }

  /** The head of the player, to place the sounds around it. */
  ears(): Ears {
    const three = getThree();
    const camera = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (!three || !camera) return { at: this.eye(), ahead: { x: 0, y: 0, z: -1 } };
    const { x, y, z } = camera.getWorldDirection(new three.Vector3());
    return { at: this.eye(), ahead: { x, y, z } };
  }
}
