import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  type OnDestroy,
  computed,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity, AframeObject3D, AframeScene } from '../../../../../shared/aframe/aframe.types';
import { SceneReflections } from '../../../../../shared/aframe/scene-reflections';
import { SceneryCoat } from '../../../../../shared/scenery/scenery-coat';
import { fullscreenStage } from '../../../../../shared/aframe/fullscreen-stage';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { Three } from '../../../../../shared/aframe/three.types';
import { isXrPresenting } from '../../../../../shared/aframe/xr-presenting';
import type { AblastDeflectorPose, AblastState, Vec3 } from '../../domain/ablast.types';
import type { DeflectorHand } from '../input/ablast-controls.types';
import type { AimRay, ScreenPoint } from '../input/aim.types';
import type { FlatView } from '../input/flat-view.types';
import { PointerAimDirective } from '../input/pointer-aim.directive';
import { DEFLECTOR_GRIP } from '../scene/ablast-deflector.constants';
import { SECTORS } from '../scene/ablast-sectors.constants';
import { edgeCue, hitCueOpacity } from '../scene/ablast-threat';
import type { ThreatCue } from '../scene/ablast-threat.types';
import { AblastVisorScreen } from '../scene/ablast-visor.screen';
import { AblastWarpFx } from '../scene/ablast-warp.fx';
import { AblastBlasts } from '../scene/effects/ablast-blasts';
import { SpiderThreads } from '../scene/effects/spider-threads';
import { threadsOf } from '../scene/effects/threads-of';
import { EnemyStock } from '../scene/enemies/enemy-stock';
import { GunStock } from '../scene/guns/gun-stock';
import { shieldOpen } from '../scene/guns/shield-open';
import { MENU_DRONE } from '../scene/enemies/menu-drone.constants';
import { sectorRoom } from '../scene/sector-room';
import { ThreatWatch } from '../scene/threat-watch';
import { visorModel } from '../scene/visor-model';
import { AblastBulletComponent } from './ablast-bullet/ablast-bullet.component';
import { AblastDeflectorComponent } from './ablast-deflector/ablast-deflector.component';
import { AblastDesktopGunComponent } from './ablast-desktop-gun/ablast-desktop-gun.component';
import { AblastEnemyComponent } from './ablast-enemy/ablast-enemy.component';
import { AblastHandComponent } from './ablast-hand/ablast-hand.component';
import { AblastPickupComponent } from './ablast-pickup/ablast-pickup.component';
import { AblastPlatformComponent } from './ablast-platform/ablast-platform.component';
import type { AblastFrame, HandGrip, HandSide } from './ablast-scene.types';
import { AblastSectorComponent } from './ablast-sector/ablast-sector.component';
import { AblastThreatCuesComponent } from './ablast-threat-cues/ablast-threat-cues.component';
import { toVec3 } from '../scene/to-vec3';

/** Height of the camera on a flat screen, as in the template. */
const EYE_HEIGHT = 1.6;
/** Flat screens use a wide camera that makes the visor look small. */
const FLAT_VISOR_ZOOM = 1.5;
/** Shape of the screen that just fits the visor at that zoom; narrower ones, such as phones, shrink it. */
const VISOR_ASPECT = 1.15;

/** The 3D arena around the player, on a flat screen or in a headset. */
@Component({
  selector: 'vrmg-ablast-scene',
  imports: [
    AblastBulletComponent,
    AblastDeflectorComponent,
    AblastDesktopGunComponent,
    AblastEnemyComponent,
    AblastHandComponent,
    AblastPickupComponent,
    AblastPlatformComponent,
    AblastSectorComponent,
    AblastThreatCuesComponent,
  ],
  hostDirectives: [{ directive: PointerAimDirective, outputs: ['aimAt', 'fire', 'ceaseFire'] }],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-scene.component.html',
  styleUrl: './ablast-scene.component.scss',
})
export class AblastSceneComponent implements OnDestroy {
  readonly state = input.required<AblastState>();
  /** Index of the sector on screen. */
  readonly scenery = input.required<number>();
  readonly reticle = input.required<ScreenPoint>();
  readonly isLocked = input.required<boolean>();
  readonly deflectorHand = input<DeflectorHand | null>(null);
  readonly vrChange = output<void>();
  readonly handPress = output<HandSide>();
  readonly handRelease = output<HandSide>();
  readonly grip = output<HandGrip>();
  readonly threat = output<ThreatCue>();

  /** Only while a headset is presenting. */
  readonly inVr = signal(false);
  /** In the headset, or with the game filling a flat screen. */
  readonly isImmersed = signal(false);
  protected readonly sectors = SECTORS;
  protected readonly menuDrone = MENU_DRONE;
  protected readonly deflectorRadius = DEFLECTOR_GRIP.desktop.radius;
  protected readonly rigPosition = computed(
    () => `${this.state().playerX.toFixed(3)} 0 ${this.state().playerZ.toFixed(3)}`
  );
  protected readonly hurtOpacity = computed(() => Math.min(0.65, this.state().hurtFlash * 1.1).toFixed(2));

  private readonly sceneRef = viewChild.required<ElementRef<AframeScene>>('scene');
  private readonly cameraRef = viewChild.required<ElementRef<AframeEntity>>('camera');
  private readonly rig = viewChild.required<ElementRef<AframeEntity>>('rig');
  private readonly leftHand = viewChild.required<AblastHandComponent>('left');
  private readonly rightHand = viewChild.required<AblastHandComponent>('right');
  private readonly desktopGun = viewChild(AblastDesktopGunComponent);
  private readonly deflectorRef = viewChild.required<unknown, ElementRef<AframeEntity>>('deflector', { read: ElementRef });
  private readonly threatCues = viewChild.required(AblastThreatCuesComponent);
  private readonly sectorViews = viewChildren(AblastSectorComponent);
  private readonly enemies = viewChildren(AblastEnemyComponent);
  private readonly pickups = viewChildren(AblastPickupComponent);
  private readonly bullets = viewChildren(AblastBulletComponent);

  private readonly reducedMotion = prefersReducedMotion();
  private readonly threatWatch = new ThreatWatch();
  private readonly stock = new EnemyStock();
  private readonly gunStock = new GunStock();
  private readonly reflections = new SceneReflections();
  protected readonly coat = new SceneryCoat();
  private blasts: AblastBlasts | null = null;
  private threads: SpiderThreads | null = null;
  private visor: AblastVisorScreen | null = null;
  private warp: AblastWarpFx | null = null;

  get scene(): AframeScene {
    return this.sceneRef().nativeElement;
  }

  ngOnDestroy(): void {
    this.visor?.dispose();
    this.warp?.dispose();
    this.blasts?.dispose();
    this.threads?.dispose();
    this.stock.dispose();
    this.gunStock.dispose();
    this.reflections.dispose();
    this.coat.dispose();
  }

  update(frame: AblastFrame): void {
    const { state, nowS, dt, guns } = frame;
    // The player moves without a new snapshot, so the rig follows the live state every frame.
    const rig = this.rig().nativeElement.object3D;
    rig?.position.set(state.playerX, 0, state.playerZ);
    rig?.rotation.set(0, this.inVr() ? 0 : -frame.turn, 0);
    this.syncActors(state, nowS);
    this.syncDeflector(state.deflectorUp ? frame.deflector : null, guns.getPose('desktop').gun.shield);
    this.desktopGun()?.apply(guns.getPose('desktop'), this.gunStock);
    this.leftHand().apply(guns.getPose('left'), this.gunStock);
    this.rightHand().apply(guns.getPose('right'), this.gunStock);
    this.desktopGun()?.glue(state.webbed.desktop, nowS);
    this.leftHand().glue(state.webbed.left, nowS);
    this.rightHand().glue(state.webbed.right, nowS);
    if (!this.reducedMotion) this.sectorViews().at(this.scenery())?.spin(nowS);

    const three = getThree();
    const camera = this.cameraRef().nativeElement.object3D;
    if (!three || !camera) return;
    this.syncThreats(frame, three, camera);
    this.createEffects(three, camera);
    this.warp?.update(dt);
    this.blasts?.update(state.explosions, dt);
    this.threads?.update(threadsOf(state.enemies));
    const room = sectorRoom(SECTORS[this.scenery()]);
    this.reflections.show(this.scene, room, 1.4);
    if (this.scene.renderer) this.coat.reflect(three, this.scene.renderer, room, 1.4);
    this.syncVisor(frame);
  }

  /** Light-speed jump; `swapScenery` runs while the flash hides the sky. */
  jump(color: string, swapScenery: () => void): void {
    if (this.warp) this.warp.start(color, swapScenery);
    else swapScenery();
  }

  cancelJump(): void {
    this.warp?.cancel();
  }

  /** What a flat screen shows, to aim in it. Null until the camera is ready. */
  flatView({ playerX, playerZ }: AblastState): FlatView | null {
    const camera = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (!camera) return null;
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360);
    return { eye: { x: playerX, y: EYE_HEIGHT, z: playerZ }, halfWidth: halfHeight * camera.aspect, halfHeight, horizon: 50 };
  }

  handRay(side: HandSide): AimRay | null {
    return this.hand(side).ray();
  }

  deflectorRay(side: HandSide): AimRay | null {
    return this.hand(side).deflectorRay();
  }

  /** Real position of the headset, so moving the body dodges shots. Null on a flat screen. */
  headPosition(): Vec3 | null {
    const three = getThree();
    const camera = this.cameraRef().nativeElement.object3D;
    if (!this.inVr() || !three || !camera) return null;
    return toVec3(camera.getWorldPosition(new three.Vector3()));
  }

  /** Where both guns are, to know which one a web reaches. Null on a flat screen. */
  hands(): Record<HandSide, Vec3> | null {
    const left = this.inVr() ? this.handRay('left') : null;
    const right = left && this.handRay('right');
    return left && right && { left: left.origin, right: right.origin };
  }

  handTrigger(side: HandSide): number {
    return this.hand(side).trigger();
  }

  /** Both thumbsticks added up. */
  sticks(): { x: number; y: number } {
    const left = this.leftHand().stick();
    const right = this.rightHand().stick();
    return { x: left.x + right.x, y: left.y + right.y };
  }

  pulse(side: HandSide, intensity: number, durationMs: number): void {
    if (this.inVr()) this.hand(side).pulse(intensity, durationMs);
  }

  /** Without a headset, the same button of A-Frame fills the screen: the gun and the pointer stay. */
  protected onVrChange(isImmersed: boolean): void {
    fullscreenStage(this.scene, this.scene.closest<HTMLElement>('.stage-card'));
    this.isImmersed.set(isImmersed);
    this.inVr.set(isImmersed && isXrPresenting(this.scene));
    this.vrChange.emit();
  }

  private hand(side: HandSide): AblastHandComponent {
    return side === 'left' ? this.leftHand() : this.rightHand();
  }

  /** The components belong to the last snapshot; move each one to where its actor is now. */
  private syncActors(state: AblastState, nowS: number): void {
    for (const view of this.enemies()) {
      const { id } = view.enemy();
      const enemy = id === MENU_DRONE.id ? MENU_DRONE : state.enemies.find((e) => e.id === id);
      if (enemy) view.sync(enemy, state.playerX, state.playerZ, nowS, this.stock);
      else this.blasts?.wreck(view, state.explosions);
    }
    for (const view of this.pickups()) {
      const pickup = state.pickups.find((p) => p.id === view.pickup().id);
      if (pickup) view.sync(pickup, nowS);
    }
    for (const view of this.bullets()) {
      const bullet = state.bullets.find((b) => b.id === view.bullet().id);
      if (bullet) view.sync(bullet);
    }
  }

  private syncDeflector(pose: AblastDeflectorPose | null, shield: number): void {
    const disc = this.deflectorRef().nativeElement.object3D;
    if (!disc) return;
    disc.visible = pose !== null;
    if (!pose) return;
    const { center, normal } = pose;
    disc.position.set(center.x, center.y, center.z);
    const size = Math.max(0.001, shieldOpen(shield));
    disc.scale.set(size, size, size);
    disc.lookAt(center.x + normal.x, center.y + normal.y, center.z + normal.z);
  }

  private syncThreats({ state, nowS, lastHit }: AblastFrame, three: Three, camera: AframeObject3D): void {
    const toView = ({ x, y, z }: Vec3): Vec3 => toVec3(camera.worldToLocal(new three.Vector3(x, y, z)));
    const head = toVec3(camera.getWorldPosition(new three.Vector3()));
    const cues = state.status === 'playing' ? this.threatWatch.cues(state.bullets, head, toView) : [];
    for (const warning of this.threatWatch.newWarnings(cues, state.bullets)) this.threat.emit(warning);
    this.threatCues().showArrows(cues, nowS);

    const showsHit = lastHit && (state.status === 'playing' || state.status === 'gameover');
    const opacity = showsHit ? hitCueOpacity(nowS - lastHit.atS) : 0;
    this.threatCues().showHit(lastHit && opacity > 0 ? edgeCue(toView(lastHit.from), 0, 0).angle : 0, opacity);
  }

  private createEffects(three: Three, camera: AframeObject3D): void {
    const world = (this.scene as AframeEntity).object3D;
    if (this.visor || !world) return;
    this.visor = new AblastVisorScreen(three, camera, !this.reducedMotion);
    this.warp = new AblastWarpFx(three, world, this.reducedMotion);
    this.blasts = new AblastBlasts(three, world, this.reducedMotion);
    this.threads = new SpiderThreads(three, world);
    this.stock.preload();
    this.gunStock.preload();
  }

  private syncVisor({ state, dt, visor }: AblastFrame): void {
    const inVr = this.inVr();
    const accent = SECTORS[this.scenery()].accent;
    const model = visorModel(state, { ...visor, inVr, accent, reducedMotion: this.reducedMotion });
    const aspect = this.cameraRef().nativeElement.getObject3D?.('camera')?.aspect ?? VISOR_ASPECT;
    this.visor?.update(model, dt, inVr ? 1 : FLAT_VISOR_ZOOM * Math.min(1, aspect / VISOR_ASPECT));
  }
}
