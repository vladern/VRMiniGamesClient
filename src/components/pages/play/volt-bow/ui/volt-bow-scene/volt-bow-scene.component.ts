import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  type OnDestroy,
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
import { handPose } from '../input/hand-poses';
import type { FireworkEvent } from '../scene/effects/firework-show.types';
import type { Footstep } from '../scene/raiders/raider-legs.types';
import { VoltBowRenderer } from '../scene/volt-bow-renderer';
import type { VoltBowFrame } from '../scene/volt-bow-renderer.types';
import { BOW_AT, FOV, PITCH, TO_SKY, TURN } from './flat-view.constants';
import type { FlatAim } from './flat-view.types';

/** The corner of the wall, the yard and whatever happens there; and the controllers or the pointer. */
@Component({
  selector: 'vrmg-volt-bow-scene',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volt-bow-scene.component.html',
  styleUrl: './volt-bow-scene.component.scss',
  host: {
    '(pointermove)': 'onPointerMove($event)',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'cancel.emit()',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class VoltBowSceneComponent implements OnDestroy {
  readonly press = output<Side>();
  readonly release = output<Side>();
  readonly swap = output<Side>();
  readonly pause = output<void>();
  /** The pointer left without shooting. */
  readonly cancel = output<void>();
  /** Right click. */
  readonly charge = output<void>();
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
  /** Mouse or finger on the stage, from -1 to 1 on each axis. */
  private pointer = { x: 0, y: 0 };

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

  bangs(): readonly FireworkEvent[] {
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

  /** Flat screen: looks a little towards the pointer, and closer while the bow is drawn. */
  flatAim(pull: number, dt: number, isPartyOn: boolean): FlatAim | null {
    const three = getThree();
    const rig: ThreeObject = this.rigRef().nativeElement.object3D;
    const camera: ThreeObject = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (!three || !rig || !camera) return null;
    const k = 1 - Math.exp(-dt * 7);
    rig.rotation.y += (-this.pointer.x * TURN.y - rig.rotation.y) * k;
    this.tilt(PITCH + this.pointer.y * TURN.x + (isPartyOn ? TO_SKY : 0), k);
    const isTall = camera.aspect < 1;
    camera.fov = (isTall ? FOV.tall : FOV.wide) - FOV.zoom * pull;
    camera.updateProjectionMatrix();
    camera.updateWorldMatrix(true, false);
    const raycaster = new three.Raycaster();
    raycaster.setFromCamera(this.pointer, camera);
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

  protected onPointerMove(event: PointerEvent): void {
    // The canvas and not the element: on the full screen they don't have the same size.
    const box = (this.scene.canvas ?? (event.currentTarget as HTMLElement)).getBoundingClientRect();
    this.pointer = {
      x: Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1)),
      y: Math.max(-1, Math.min(1, 1 - ((event.clientY - box.top) / box.height) * 2)),
    };
  }

  protected onPointerDown(event: PointerEvent): void {
    if (this.inVr() || (event.target as HTMLElement).tagName === 'BUTTON') return;
    this.onPointerMove(event);
    if (event.button === 2) return this.charge.emit();
    if (event.button !== 0) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.press.emit('right');
  }

  protected onPointerUp(event: PointerEvent): void {
    if (event.button === 0 && !this.inVr()) this.release.emit('right');
  }

  /** The camera itself, not the rig: the player's eyes stay at the same height. */
  private tilt(to: number, k: number): void {
    const camera: ThreeObject = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (camera) camera.rotation.x += (to - camera.rotation.x) * k;
  }

  /** Where the player looks from. */
  eye(): Vec3 {
    const three = getThree();
    const camera = this.cameraRef().nativeElement.object3D;
    if (!three || !camera) return { x: 0, y: 1.6, z: 0 };
    const { x, y, z } = camera.getWorldPosition(new three.Vector3());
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
