import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ScoreEntry } from '../../../core/domain/models';
import { ensureArcadeModelTintComponent } from '../../../core/infrastructure/aframe-model-tint.helper';
import { GraphqlGateway } from '../../../core/infrastructure/graphql.gateway';
import { SoundService } from '../../../core/infrastructure/sound.service';
import { readXrThumbstick } from '../../../core/infrastructure/vr-controller.helper';
import {
  GameboyShellComponent,
  type GameboyDpadEvent,
  prefersHandheldLayout,
} from '../../../shared/ui/gameboy-shell.component';
import {
  type AblastEnemy,
  type AblastEnemyType,
  AblastEngine,
  type AblastEvent,
  type AblastState,
  type Vec3,
} from '../domain/ablast.engine';
import { AblastWeaponAnimator, type BlasterSlot } from '../domain/ablast-weapon-anim.helper';

interface XrSessionLike {
  requestAnimationFrame?: (callback: (time: number, frame?: unknown) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

interface ThreeVector3 {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): ThreeVector3;
  applyQuaternion(q: unknown): ThreeVector3;
  normalize(): ThreeVector3;
}

interface ThreeRaycaster {
  setFromCamera(coords: { x: number; y: number }, camera: unknown): void;
  ray: { origin: ThreeVector3; direction: ThreeVector3 };
}

interface ThreeLike {
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3;
  Quaternion: new () => unknown;
  Raycaster: new () => ThreeRaycaster;
}

interface AframeEntityLike extends HTMLElement {
  is?: (state: string) => boolean;
  renderer?: {
    xr?: {
      isPresenting?: boolean;
      getSession?: () => XrSessionLike | null;
    };
  };
  object3D?: {
    visible: boolean;
    position: { set(x: number, y: number, z: number): void };
    rotation: { set(x: number, y: number, z: number): void };
    scale: { set(x: number, y: number, z: number): void };
    lookAt(x: number, y: number, z: number): void;
    updateMatrixWorld?(force?: boolean): void;
    getWorldPosition(target: ThreeVector3): ThreeVector3;
    getWorldQuaternion(target: unknown): unknown;
  };
  components?: Record<string, { controller?: { gamepad?: { axes?: readonly number[] } } }>;
  getObject3D?(name: string): unknown;
}

@Component({
  selector: 'vrmg-ablast-page',
  standalone: true,
  imports: [RouterLink, GameboyShellComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="game-shell">
      <header class="topbar">
        <div class="left-group">
          <a routerLink="/" class="btn btn-ghost">← Hub</a>
          <div>
            <h1 class="mono title">A-BLAST <span class="badge">WEBXR FORK</span></h1>
            <p class="sub">
              Aim &amp; Hold/Click (or Space) to blast · WASD to dodge · Dual VR blasters in WebXR
            </p>
          </div>
        </div>

        <div class="hud-pills mono">
          <span class="pill">WAVE {{ snapshot().wave || 1 }}/{{ snapshot().maxWaves }}</span>
          <span class="pill">SCORE {{ snapshot().score }}</span>
          <span class="pill">COMBO x{{ Math.max(1, snapshot().combo) }}</span>
          <span class="pill hp-pill" [class.danger]="snapshot().health <= 2">
            HP {{ snapshot().health }}/{{ snapshot().maxHealth }}
          </span>
        </div>

        <div class="actions">
          <button type="button" class="btn btn-ghost" (click)="sound.toggleSfx()">
            SFX: {{ sound.sfxEnabled() ? 'ON' : 'OFF' }}
          </button>
          <button type="button" class="btn btn-ghost" (click)="toggleMusic()">
            Music: {{ sound.musicEnabled() ? 'ON' : 'OFF' }}
          </button>
          <button type="button" class="btn btn-ghost" (click)="toggleViewMode()">
            {{ viewMode() === '3d' ? '2D Arcade' : '3D WebXR' }}
          </button>
          <button type="button" class="btn btn-amber" (click)="startOrRestart()">
            {{ snapshot().status === 'playing' ? 'Restart' : 'Start Wave' }}
          </button>
        </div>
      </header>

      <div class="arena-grid">
        <section class="card stage-card">
          @if (viewMode() === '3d') {
            <div
              class="vr-wrap"
              (pointermove)="onPointerMove($event)"
              (pointerdown)="onPointerDown($event)"
              (pointerup)="onPointerUp()"
              (pointerleave)="onPointerUp()"
            >
              <a-scene
                #sceneEl
                embedded
                renderer="antialias: true; colorManagement: true; powerPreference: high-performance"
                vr-mode-ui="enabled: true"
                class="vr-scene"
                (enter-vr)="onEnterVr()"
                (exit-vr)="onExitVr()"
              >
                <a-sky src="url(/ablast/sky.jpg)" rotation="0 90 0"></a-sky>
                <a-light type="ambient" color="#d8e6ff" intensity="0.95"></a-light>
                <a-light type="directional" color="#ffffff" intensity="0.85" position="2 8 6"></a-light>
                <a-entity light="type: hemisphere; color: #ffffff; groundColor: #79a8bb; intensity: 0.85"></a-entity>

                <!-- Original A-Blast Arena Border & Giant Rotating Rings -->
                <a-entity gltf-model="url(/models/ablast/border.glb)" position="0 0 0"></a-entity>
                <a-entity
                  gltf-model="url(/models/ablast/ring.glb)"
                  vrmg-model-tint="color: #1c3352; emissive: #00f5d4; emissiveIntensity: 0.25"
                  position="0 0 0"
                  scale="1.3 1.3 1.3"
                  animation="property: rotation; to: 0 360 180; loop: true; dur: 50000; easing: linear"
                ></a-entity>
                <a-entity
                  gltf-model="url(/models/ablast/ring.glb)"
                  vrmg-model-tint="color: #1c3352; emissive: #ff9f1c; emissiveIntensity: 0.2"
                  position="0 0 0"
                  rotation="90 0 0"
                  animation="property: rotation; to: 90 360 180; loop: true; dur: 30000; easing: linear"
                ></a-entity>

                <!-- Player Rig + Camera + Dual VR Guns -->
                <a-entity #playerRig [attr.position]="playerRigPos()">
                  <a-camera
                    #cameraEl
                    fov="82"
                    position="0 1.6 0"
                    look-controls="mouseEnabled: false; touchEnabled: false"
                    wasd-controls="enabled: false"
                  >
                    @if (!inVr()) {
                      <a-entity #desktopGun position="0.26 -0.24 -0.46">
                        <a-entity
                          gltf-model="url(/models/ablast/gun.glb)"
                          rotation="46 0 0"
                          scale="0.85 0.85 0.85"
                        ></a-entity>
                        <a-entity #desktopFlash position="0 -0.04 -0.28" visible="false">
                          <a-cone radius-bottom="0.065" radius-top="0.005" height="0.24" rotation="-90 0 0" material="color: #24caff; emissive: #24caff; shader: flat; transparent: true; opacity: 0.9; depthWrite: false"></a-cone>
                          <a-ring radius-inner="0.02" radius-outer="0.095" material="color: #ffffff; emissive: #24caff; shader: flat; side: double; transparent: true; opacity: 0.92; depthWrite: false"></a-ring>
                        </a-entity>
                      </a-entity>
                    }
                    <a-sphere
                      radius="0.45"
                      position="0 0 -0.15"
                      [attr.material]="hurtSphereMaterial()"
                    ></a-sphere>
                  </a-camera>

                  <a-entity
                    #leftHand
                    meta-touch-controls="hand: left; model: false"
                    (triggerdown)="onHandTriggerDown('left')"
                    (triggerup)="onHandTriggerUp('left')"
                  >
                    <a-entity #leftGun>
                      <a-entity gltf-model="url(/models/ablast/gun.glb)" position="0 0.015 0.03" rotation="0 0 0" scale="1 1 1"></a-entity>
                      <a-entity #leftMuzzle position="0 -0.18 -0.12"></a-entity>
                      <a-entity #leftAim position="0 -1.9688 -1.0144"></a-entity>
                      <a-entity line="start: 0 -0.18 -0.12; end: 0 -16.28 -8.17; color: #24caff; opacity: 0.82"></a-entity>
                      <a-entity #leftFlash position="0 -0.18 -0.12" rotation="-63.4 0 0" visible="false">
                        <a-cone radius-bottom="0.075" radius-top="0.005" height="0.28" rotation="-90 0 0" material="color: #24caff; emissive: #24caff; shader: flat; transparent: true; opacity: 0.92; depthWrite: false"></a-cone>
                        <a-ring radius-inner="0.025" radius-outer="0.11" material="color: #ffffff; emissive: #24caff; shader: flat; side: double; transparent: true; opacity: 0.95; depthWrite: false"></a-ring>
                      </a-entity>
                    </a-entity>
                  </a-entity>

                  <a-entity
                    #rightHand
                    meta-touch-controls="hand: right; model: false"
                    (triggerdown)="onHandTriggerDown('right')"
                    (triggerup)="onHandTriggerUp('right')"
                  >
                    <a-entity #rightGun>
                      <a-entity gltf-model="url(/models/ablast/gun.glb)" position="0 0.015 0.03" rotation="0 0 0" scale="1 1 1"></a-entity>
                      <a-entity #rightMuzzle position="0 -0.18 -0.12"></a-entity>
                      <a-entity #rightAim position="0 -1.9688 -1.0144"></a-entity>
                      <a-entity line="start: 0 -0.18 -0.12; end: 0 -16.28 -8.17; color: #ff9f1c; opacity: 0.82"></a-entity>
                      <a-entity #rightFlash position="0 -0.18 -0.12" rotation="-63.4 0 0" visible="false">
                        <a-cone radius-bottom="0.075" radius-top="0.005" height="0.28" rotation="-90 0 0" material="color: #ff9f1c; emissive: #ff9f1c; shader: flat; transparent: true; opacity: 0.92; depthWrite: false"></a-cone>
                        <a-ring radius-inner="0.025" radius-outer="0.11" material="color: #ffffff; emissive: #ff9f1c; shader: flat; side: double; transparent: true; opacity: 0.95; depthWrite: false"></a-ring>
                      </a-entity>
                    </a-entity>
                  </a-entity>
                </a-entity>

                <!-- 3D In-VR HUD & Shoot-to-Start Target -->
                <a-entity position="0 3.35 -5.5">
                  <a-text [attr.value]="vrHudText()" align="center" color="#24caff" width="7"></a-text>
                  @if (snapshot().status !== 'playing') {
                    <a-text
                      position="0 -0.55 0"
                      [attr.value]="vrPromptText()"
                      align="center"
                      color="#ffb911"
                      width="6.5"
                    ></a-text>
                    <a-entity
                      gltf-model="url(/models/ablast/enemy0.glb)"
                      position="0 -1.65 -1.0"
                      rotation="0 180 0"
                      scale="1.25 1.25 1.25"
                    ></a-entity>
                  }
                </a-entity>

                <!-- Enemies (updated via object3D in tick) -->
                @for (enemy of snapshot().enemies; track enemy.id) {
                  <a-entity [attr.data-eid]="enemy.id" [attr.position]="enemy.x + ' ' + enemy.y + ' ' + enemy.z">
                    <a-entity
                      [attr.gltf-model]="enemyModelUrl(enemy.type)"
                      rotation="0 180 0"
                      [attr.scale]="enemyScale(enemy)"
                    ></a-entity>
                    @if (enemy.hitFlash > 0) {
                      <a-ring
                        radius-inner="0.52"
                        radius-outer="0.68"
                        material="color: #ffffff; emissive: #ffffff; emissiveIntensity: 1; side: double; transparent: true; opacity: 0.9; depthWrite: false"
                      ></a-ring>
                    }
                    @if (enemy.isCharging) {
                      <a-ring
                        radius-inner="0.48"
                        radius-outer="0.6"
                        material="color: #ff4d6d; emissive: #ff4d6d; emissiveIntensity: 0.95; side: double; transparent: true; opacity: 0.9; depthWrite: false"
                      ></a-ring>
                    }
                  </a-entity>
                }

                <!-- Bullets (updated via object3D in tick) -->
                @for (b of snapshot().bullets; track b.id) {
                  <a-entity
                    [attr.data-bid]="b.id"
                    [attr.position]="b.x + ' ' + b.y + ' ' + b.z"
                    [attr.rotation]="bulletRotationAttr(b)"
                    [attr.gltf-model]="b.fromPlayer ? 'url(/models/ablast/player-bullet.glb)' : 'url(/models/ablast/enemy-bullet.glb)'"
                    [attr.scale]="b.fromPlayer ? '0.15 0.15 0.12' : '0.25 0.25 0.15'"
                  ></a-entity>
                }

                <!-- Explosions -->
                @for (exp of snapshot().explosions; track exp.id) {
                  <a-ring
                    [attr.position]="exp.x + ' ' + exp.y + ' ' + exp.z"
                    [attr.radius-inner]="0.15 + (exp.age / exp.maxAge) * exp.scale * 0.6"
                    [attr.radius-outer]="0.35 + (exp.age / exp.maxAge) * exp.scale * 1.1"
                    [attr.material]="'color: ' + exp.color + '; emissive: ' + exp.color + '; transparent: true; opacity: ' + (1 - exp.age / exp.maxAge).toFixed(2) + '; side: double; depthWrite: false'"
                  ></a-ring>
                }
              </a-scene>

              <div
                class="crosshair"
                [class.locked]="targetLocked()"
                [style.left.%]="reticleX()"
                [style.top.%]="reticleY()"
              >
                +
              </div>
            </div>
          } @else {
            <div class="canvas-wrap">
              <canvas
                #arcadeCanvas
                width="760"
                height="460"
                class="arcade-canvas"
                (pointermove)="onPointerMove($event)"
                (pointerdown)="onPointerDown($event)"
                (pointerup)="onPointerUp()"
                (pointerleave)="onPointerUp()"
              ></canvas>
            </div>
          }

          @if (snapshot().status !== 'playing') {
            <div class="overlay">
              <div class="overlay-card">
                <h2 class="mono">
                  @if (snapshot().status === 'victory') {
                    SECTOR CLEARED!
                  } @else if (snapshot().status === 'gameover') {
                    SHIELDS DEPLETED
                  } @else {
                    A-BLAST WEBXR
                  }
                </h2>
                <p class="muted">
                  @if (snapshot().status === 'menu') {
                    Blast incoming cyber drone waves, shoot down enemy plasma fire, and dodge with WASD or VR thumbsticks.
                  } @else {
                    Final Score: <strong>{{ snapshot().score }}</strong> · Wave {{ snapshot().wave }} · Accuracy {{ accuracyPct() }}%
                  }
                </p>
                <button type="button" class="btn btn-amber" (click)="startOrRestart()">
                  {{ snapshot().status === 'menu' ? 'Launch Wave 1' : 'Play Again' }}
                </button>
              </div>
            </div>
          } @else if (snapshot().waveBannerTimer > 0) {
            <div class="wave-banner mono">WAVE {{ snapshot().wave }}</div>
          }

          @if (showHandheldDeck()) {
            <vrmg-gameboy-shell
              [viewMode]="viewMode() === '3d' ? 'vr' : '2d'"
              (viewChange)="viewMode.set($event === 'vr' ? '3d' : '2d')"
              (dpadChange)="onHandheldDpad($event)"
              (pressA)="fireCenterShot()"
              (pressB)="fireCenterShot()"
              (pressStart)="startOrRestart()"
            />
          }
        </section>

        <aside class="card side-panel">
          <h3 class="mono">TELEMETRY</h3>
          <div class="stat-grid mono">
            <div><span class="lbl">ACCURACY</span><strong>{{ accuracyPct() }}%</strong></div>
            <div><span class="lbl">KILLS</span><strong>{{ snapshot().enemiesKilled }}</strong></div>
            <div><span class="lbl">SHOTS</span><strong>{{ snapshot().shotsFired }}</strong></div>
            <div><span class="lbl">HITS</span><strong>{{ snapshot().shotsHit }}</strong></div>
          </div>

          <h3 class="mono board-title">TOP BLASTERS</h3>
          @if (leaderboard().length === 0) {
            <p class="muted">No scores yet. Launch Wave 1!</p>
          } @else {
            <ol class="board-list">
              @for (row of leaderboard(); track row.id) {
                <li>
                  <span>{{ row.playerName }}</span>
                  <span class="mono amber">{{ row.score }} pts · W{{ row.level }}</span>
                </li>
              }
            </ol>
          }
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .game-shell { max-width: 1280px; margin: 0 auto; padding: 1rem 1.25rem 2rem; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .left-group { display: flex; align-items: center; gap: 0.9rem; }
    .title { margin: 0; font-size: 1.35rem; letter-spacing: 0.06em; }
    .badge { font-size: 0.68rem; color: #090b12; background: #ff9f1c; padding: 0.16rem 0.45rem; border-radius: 6px; vertical-align: middle; }
    .sub { margin: 0.2rem 0 0; color: var(--text-muted); font-size: 0.82rem; }
    .hud-pills, .actions { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
    .pill { background: rgba(255,255,255,0.05); border: 1px solid var(--border-subtle); border-radius: 999px; padding: 0.3rem 0.7rem; font-size: 0.78rem; }
    .hp-pill.danger { border-color: #ff4d6d; color: #ff4d6d; }
    .btn-amber { background: linear-gradient(135deg, #ff9f1c, #ff5400); color: #090b12; font-weight: 700; }
    .arena-grid { display: grid; grid-template-columns: 1fr 290px; gap: 1.1rem; align-items: start; }
    @media (max-width: 960px) { .arena-grid { grid-template-columns: 1fr; } }
    .stage-card { position: relative; padding: 0; overflow: hidden; min-height: 500px; }
    .vr-wrap, .canvas-wrap { position: relative; width: 100%; height: 520px; background: #070914; cursor: crosshair; overflow: hidden; }
    a-scene, .vr-scene, .arcade-canvas { position: relative; width: 100%; height: 520px; display: block; overflow: hidden; }
    .crosshair { position: absolute; transform: translate(-50%, -50%); color: #24caff; font-size: 1.5rem; font-weight: 700; pointer-events: none; text-shadow: 0 0 8px #24caff; user-select: none; transition: transform 0.08s ease, color 0.08s ease; }
    .crosshair.locked { color: #ff4d6d; text-shadow: 0 0 10px #ff4d6d; transform: translate(-50%, -50%) scale(1.25); }
    .overlay { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(7, 9, 20, 0.76); backdrop-filter: blur(6px); z-index: 4; }
    .overlay-card { text-align: center; padding: 1.5rem 2rem; background: rgba(15, 19, 36, 0.94); border: 1px solid rgba(255, 159, 28, 0.4); border-radius: 14px; max-width: 420px; }
    .overlay-card h2 { margin: 0 0 0.5rem; color: #ff9f1c; }
    .wave-banner { position: absolute; top: 1rem; left: 50%; transform: translateX(-50%); background: rgba(9, 12, 24, 0.85); border: 1px solid #ff9f1c; color: #ff9f1c; padding: 0.4rem 1.1rem; border-radius: 999px; font-size: 0.95rem; pointer-events: none; z-index: 3; }
    .side-panel { padding: 1.1rem; }
    .side-panel h3 { margin: 0 0 0.75rem; font-size: 0.85rem; letter-spacing: 0.08em; }
    .board-title { margin-top: 1.25rem !important; }
    .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
    .stat-grid div { background: rgba(255,255,255,0.03); border-radius: 8px; padding: 0.55rem; display: flex; flex-direction: column; gap: 0.2rem; }
    .lbl { font-size: 0.68rem; color: var(--text-muted); }
    .board-list { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.5rem; font-size: 0.88rem; }
    .board-list li { display: flex; justify-content: space-between; gap: 0.5rem; }
    .amber { color: #ff9f1c; }
    .muted { color: var(--text-muted); font-size: 0.85rem; }
  `],
})
export class AblastPageComponent implements AfterViewInit, OnDestroy {
  readonly Math = Math;
  readonly sound = inject(SoundService);
  private readonly gateway = inject(GraphqlGateway);
  private readonly engine = new AblastEngine();
  private readonly weaponAnim = new AblastWeaponAnimator();

  @ViewChild('sceneEl') sceneEl?: ElementRef<AframeEntityLike>;
  @ViewChild('cameraEl') cameraEl?: ElementRef<AframeEntityLike>;
  @ViewChild('playerRig') playerRigEl?: ElementRef<AframeEntityLike>;
  @ViewChild('leftHand') leftHandEl?: ElementRef<AframeEntityLike>;
  @ViewChild('rightHand') rightHandEl?: ElementRef<AframeEntityLike>;
  @ViewChild('desktopGun') desktopGunEl?: ElementRef<AframeEntityLike>;
  @ViewChild('leftGun') leftGunEl?: ElementRef<AframeEntityLike>;
  @ViewChild('rightGun') rightGunEl?: ElementRef<AframeEntityLike>;
  @ViewChild('leftMuzzle') leftMuzzleEl?: ElementRef<AframeEntityLike>;
  @ViewChild('leftAim') leftAimEl?: ElementRef<AframeEntityLike>;
  @ViewChild('rightMuzzle') rightMuzzleEl?: ElementRef<AframeEntityLike>;
  @ViewChild('rightAim') rightAimEl?: ElementRef<AframeEntityLike>;
  @ViewChild('desktopFlash') desktopFlashEl?: ElementRef<AframeEntityLike>;
  @ViewChild('leftFlash') leftFlashEl?: ElementRef<AframeEntityLike>;
  @ViewChild('rightFlash') rightFlashEl?: ElementRef<AframeEntityLike>;
  @ViewChild('arcadeCanvas') arcadeCanvas?: ElementRef<HTMLCanvasElement>;

  readonly snapshot = signal<AblastState>(this.cloneState(this.engine.getState()));
  readonly viewMode = signal<'3d' | '2d'>('3d');
  readonly inVr = signal(false);
  readonly targetLocked = signal(false);
  readonly reticleX = signal(50);
  readonly reticleY = signal(50);
  readonly leaderboard = signal<ScoreEntry[]>([]);
  readonly showHandheldDeck = signal(prefersHandheldLayout());

  readonly playerRigPos = computed(() => {
    const s = this.snapshot();
    return `${s.playerX.toFixed(3)} 0 ${s.playerZ.toFixed(3)}`;
  });

  readonly vrHudText = computed(() => {
    const s = this.snapshot();
    return `WAVE ${s.wave || 1}/${s.maxWaves}  |  SCORE ${s.score}  |  HP ${s.health}/${s.maxHealth}`;
  });

  readonly vrPromptText = computed(() => {
    const st = this.snapshot().status;
    if (st === 'victory') return 'SECTOR CLEARED! PULL TRIGGER TO PLAY AGAIN';
    if (st === 'gameover') return 'SHIELDS DEPLETED! PULL TRIGGER TO RETRY';
    return 'PULL TRIGGER TO LAUNCH WAVE 1';
  });

  readonly accuracyPct = computed(() => {
    const s = this.snapshot();
    return s.shotsFired === 0 ? 100 : Math.round((s.shotsHit / s.shotsFired) * 100);
  });

  private readonly keysDown = new Set<string>();
  private readonly dpadHeld = { up: false, down: false, left: false, right: false };
  private pointerHeld = false;
  private leftTriggerHeld = false;
  private rightTriggerHeld = false;
  private fireCooldown = 0;
  private rafId: number | null = null;
  private xrRafId: number | null = null;
  private xrRafSession: XrSessionLike | null = null;
  private lastTs = 0;
  private submittedResult = false;
  private bgMusic: HTMLAudioElement | null = null;
  private lastRenderKey = '';

  private readonly loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.tick(dt);
    this.scheduleNextFrame();
  };

  constructor() {
    ensureArcadeModelTintComponent();
    this.sound.setSceneActive(false);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('a-fullscreen');
    }
    void this.refreshLeaderboard();
  }

  ngAfterViewInit(): void {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('a-fullscreen');
    }
    this.lastTs = performance.now();
    this.scheduleNextFrame();
  }

  ngOnDestroy(): void {
    this.cancelScheduledFrames();
    this.stopMusic();
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('a-fullscreen');
    }
  }

  private cancelScheduledFrames(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.xrRafId !== null && this.xrRafSession?.cancelAnimationFrame) {
      this.xrRafSession.cancelAnimationFrame(this.xrRafId);
    }
    this.xrRafId = null;
    this.xrRafSession = null;
  }

  private scheduleNextFrame(): void {
    const scene = this.sceneEl?.nativeElement;
    const presenting =
      this.viewMode() === '3d' &&
      Boolean(scene?.is?.('vr-mode') || scene?.renderer?.xr?.isPresenting);
    const session = presenting ? scene?.renderer?.xr?.getSession?.() : null;

    if (session && typeof session.requestAnimationFrame === 'function') {
      this.xrRafSession = session;
      this.xrRafId = session.requestAnimationFrame((time: number) => this.loop(time));
    } else {
      this.xrRafSession = null;
      this.xrRafId = null;
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  onEnterVr(): void {
    this.inVr.set(true);
    this.lastTs = performance.now();
    this.cancelScheduledFrames();
    this.scheduleNextFrame();
  }

  onExitVr(): void {
    this.inVr.set(false);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('a-fullscreen');
    }
    this.lastTs = performance.now();
    this.cancelScheduledFrames();
    this.scheduleNextFrame();
  }

  onHandTriggerDown(hand: 'left' | 'right'): void {
    if (hand === 'left') {
      this.leftTriggerHeld = true;
      this.fireFromHand(this.leftHandEl?.nativeElement, 'left');
    } else {
      this.rightTriggerHeld = true;
      this.fireFromHand(this.rightHandEl?.nativeElement, 'right');
    }
    this.fireCooldown = 0.14;
  }

  onHandTriggerUp(hand: 'left' | 'right'): void {
    if (hand === 'left') this.leftTriggerHeld = false;
    else this.rightTriggerHeld = false;
  }

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.keysDown.clear();
    this.pointerHeld = false;
    this.leftTriggerHeld = false;
    this.rightTriggerHeld = false;
    this.dpadHeld.up = false;
    this.dpadHeld.down = false;
    this.dpadHeld.left = false;
    this.dpadHeld.right = false;
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(ev: KeyboardEvent): void {
    const key = ev.key.toLowerCase();
    this.keysDown.add(key);
    if (key === ' ' || key === 'f') {
      ev.preventDefault();
      if (!ev.repeat && this.fireCooldown <= 0) {
        this.fireCenterShot();
        this.fireCooldown = 0.16;
      }
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(ev: KeyboardEvent): void {
    this.keysDown.delete(ev.key.toLowerCase());
  }

  toggleViewMode(): void {
    this.viewMode.update((m) => (m === '3d' ? '2d' : '3d'));
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
    if (this.sound.musicEnabled() && this.snapshot().status === 'playing') {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  startOrRestart(): void {
    this.sound.unlockAudio();
    this.submittedResult = false;
    this.fireCooldown = 0;
    this.weaponAnim.reset();
    this.engine.startGame();
    this.snapshot.set(this.cloneState(this.engine.getState()));
    if (this.sound.musicEnabled()) {
      this.startMusic();
    }
  }

  onHandheldDpad(ev: GameboyDpadEvent): void {
    this.dpadHeld[ev.direction] = ev.active;
  }

  onPointerMove(ev: PointerEvent): void {
    const target = ev.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.reticleX.set(Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100)));
    this.reticleY.set(Math.max(5, Math.min(95, ((ev.clientY - rect.top) / rect.height) * 100)));
    this.updateReticleLock();
  }

  onPointerDown(ev: PointerEvent): void {
    this.onPointerMove(ev);
    if (this.snapshot().status !== 'playing') return;
    this.pointerHeld = true;
    this.firePointerShot();
    this.fireCooldown = 0.16;
  }

  onPointerUp(): void {
    this.pointerHeld = false;
  }

  private firePointerShot(): void {
    this.sound.unlockAudio();
    const ray = this.computePointerRay();
    const assistedDir = this.findAimAssistDir(ray.origin, ray.dir);
    const spawnOrigin = {
      x: ray.origin.x + assistedDir.x * 0.55,
      y: ray.origin.y - 0.08 + assistedDir.y * 0.55,
      z: ray.origin.z + assistedDir.z * 0.55,
    };
    const evs = this.engine.firePlayerShot(spawnOrigin, assistedDir);
    if (evs.length > 0) this.weaponAnim.triggerFire('desktop');
    this.handleEvents(evs);
  }

  fireCenterShot(): void {
    if (this.snapshot().status !== 'playing') return;
    this.sound.unlockAudio();
    const THREE = (window as unknown as { THREE?: ThreeLike }).THREE;
    const camEl = this.cameraEl?.nativeElement;
    if (this.viewMode() === '3d' && THREE && camEl?.object3D) {
      const origin = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      camEl.object3D.getWorldPosition(origin);
      camEl.object3D.getWorldQuaternion(quat);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(quat).normalize();
      const assistedDir = this.findAimAssistDir(origin, dir);
      const evs = this.engine.firePlayerShot(
        { x: origin.x + assistedDir.x * 0.55, y: origin.y - 0.08 + assistedDir.y * 0.55, z: origin.z + assistedDir.z * 0.55 },
        assistedDir
      );
      if (evs.length > 0) this.weaponAnim.triggerFire('desktop');
      this.handleEvents(evs);
      return;
    }
    const s = this.engine.getState();
    const origin = { x: s.playerX, y: 1.55, z: s.playerZ };
    const evs = this.engine.firePlayerShot(origin, this.findAimAssistDir(origin, { x: 0, y: 0.04, z: -1 }));
    if (evs.length > 0) this.weaponAnim.triggerFire('desktop');
    this.handleEvents(evs);
  }

  private fireFromHand(handEl?: AframeEntityLike, slot: BlasterSlot = 'right'): void {
    if (this.snapshot().status !== 'playing') {
      this.weaponAnim.triggerFire(slot);
      this.startOrRestart();
      return;
    }
    const THREE = (window as unknown as { THREE?: ThreeLike }).THREE;
    const muzzleEl = slot === 'left' ? this.leftMuzzleEl?.nativeElement : this.rightMuzzleEl?.nativeElement;
    const aimEl = slot === 'left' ? this.leftAimEl?.nativeElement : this.rightAimEl?.nativeElement;
    if (!THREE || !handEl?.object3D || !muzzleEl?.object3D || !aimEl?.object3D) return;

    // Force matrixWorld sync because triggerdown fires inside updateButtons() before scene render.
    this.playerRigEl?.nativeElement?.object3D?.updateMatrixWorld?.(true);
    handEl.object3D.updateMatrixWorld?.(true);

    const muzzleVec = muzzleEl.object3D.getWorldPosition(new THREE.Vector3());
    const aimVec = aimEl.object3D.getWorldPosition(new THREE.Vector3());
    const rawDir = {
      x: aimVec.x - muzzleVec.x,
      y: aimVec.y - muzzleVec.y,
      z: aimVec.z - muzzleVec.z,
    };
    const dLen = Math.hypot(rawDir.x, rawDir.y, rawDir.z) || 1;
    const normDir = { x: rawDir.x / dLen, y: rawDir.y / dLen, z: rawDir.z / dLen };
    const muzzleOrigin = { x: muzzleVec.x, y: muzzleVec.y, z: muzzleVec.z };
    const assistedDir = this.findAimAssistDir(muzzleOrigin, normDir);
    const evs = this.engine.firePlayerShot(muzzleOrigin, assistedDir);
    if (evs.length > 0) this.weaponAnim.triggerFire(slot);
    this.handleEvents(evs);
  }

  private computePointerRay(): { origin: Vec3; dir: Vec3 } {
    const ndcX = (this.reticleX() / 100) * 2 - 1;
    const ndcY = -((this.reticleY() / 100) * 2 - 1);
    const THREE = (window as unknown as { THREE?: ThreeLike }).THREE;
    const camObj = this.cameraEl?.nativeElement?.getObject3D?.('camera');
    if (this.viewMode() === '3d' && THREE && camObj) {
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camObj);
      return {
        origin: { x: raycaster.ray.origin.x, y: raycaster.ray.origin.y, z: raycaster.ray.origin.z },
        dir: { x: raycaster.ray.direction.x, y: raycaster.ray.direction.y, z: raycaster.ray.direction.z },
      };
    }
    const s = this.engine.getState();
    return {
      origin: { x: s.playerX, y: 1.55, z: s.playerZ },
      dir: { x: ndcX * 0.85, y: ndcY * 0.55 + 0.05, z: -1 },
    };
  }

  private findAimAssistDir(origin: Vec3, rawDir: Vec3): Vec3 {
    const len = Math.hypot(rawDir.x, rawDir.y, rawDir.z) || 1;
    const dx = rawDir.x / len;
    const dy = rawDir.y / len;
    const dz = rawDir.z / len;
    const state = this.engine.getState();

    let bestTarget: Vec3 | null = null;
    let bestT = Infinity;

    for (const enemy of state.enemies) {
      const vx = enemy.x - origin.x;
      const vy = enemy.y - origin.y;
      const vz = enemy.z - origin.z;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj <= 0.5) continue;
      const px = origin.x + dx * proj;
      const py = origin.y + dy * proj;
      const pz = origin.z + dz * proj;
      const perp = Math.hypot(enemy.x - px, enemy.y - py, enemy.z - pz);
      if (perp <= enemy.radius * 1.45 && proj < bestT) {
        bestT = proj;
        bestTarget = { x: enemy.x, y: enemy.y, z: enemy.z };
      }
    }

    if (!bestTarget) {
      for (const b of state.bullets) {
        if (b.fromPlayer) continue;
        const vx = b.x - origin.x;
        const vy = b.y - origin.y;
        const vz = b.z - origin.z;
        const proj = vx * dx + vy * dy + vz * dz;
        if (proj <= 0.5) continue;
        const perp = Math.hypot(b.x - (origin.x + dx * proj), b.y - (origin.y + dy * proj), b.z - (origin.z + dz * proj));
        if (perp <= b.radius * 1.8 && proj < bestT) {
          bestT = proj;
          bestTarget = { x: b.x, y: b.y, z: b.z };
        }
      }
    }

    if (!bestTarget) return { x: dx, y: dy, z: dz };
    const tx = bestTarget.x - origin.x;
    const ty = bestTarget.y - origin.y;
    const tz = bestTarget.z - origin.z;
    const tlen = Math.hypot(tx, ty, tz) || 1;
    return { x: tx / tlen, y: ty / tlen, z: tz / tlen };
  }

  private updateReticleLock(): void {
    if (this.snapshot().status !== 'playing') {
      this.targetLocked.set(false);
      return;
    }
    const ray = this.computePointerRay();
    const assisted = this.findAimAssistDir(ray.origin, ray.dir);
    const len = Math.hypot(ray.dir.x, ray.dir.y, ray.dir.z) || 1;
    const dot =
      (ray.dir.x / len) * assisted.x +
      (ray.dir.y / len) * assisted.y +
      (ray.dir.z / len) * assisted.z;
    this.targetLocked.set(dot < 0.99995);
  }

  enemyModelUrl(type: AblastEnemyType): string {
    if (type === 'striker') return 'url(/models/ablast/enemy1.glb)';
    if (type === 'heavy') return 'url(/models/ablast/enemy2.glb)';
    if (type === 'boss') return 'url(/models/ablast/enemy3.glb)';
    return 'url(/models/ablast/enemy0.glb)';
  }

  enemyTint(enemy: AblastEnemy): string {
    const color = enemy.hitFlash > 0 ? '#ffffff' : enemy.isCharging ? '#ff4d6d' : enemy.color;
    return `color: ${color}; emissive: ${color}; emissiveIntensity: ${enemy.hitFlash > 0 ? 0.95 : 0.65}`;
  }

  enemyScale(enemy: AblastEnemy): string {
    const s = enemy.type === 'boss' ? 1.25 : enemy.type === 'heavy' ? 1.05 : 0.9;
    return `${s} ${s} ${s}`;
  }

  bulletRotationAttr(b: { vx: number; vy: number; vz: number }): string {
    const horiz = Math.hypot(b.vx, b.vz) || 1e-6;
    const yawDeg = (Math.atan2(b.vx, b.vz) * 180) / Math.PI;
    const pitchDeg = (-Math.atan2(b.vy, horiz) * 180) / Math.PI;
    return `${pitchDeg.toFixed(1)} ${yawDeg.toFixed(1)} 0`;
  }

  hurtSphereMaterial(): string {
    const opacity = Math.min(0.65, this.snapshot().hurtFlash * 1.1).toFixed(2);
    return `color: #ff2a55; shader: flat; side: back; transparent: true; opacity: ${opacity}; depthTest: false; depthWrite: false`;
  }

  private tick(dt: number): void {
    let dx = (this.dpadHeld.right ? 1 : 0) - (this.dpadHeld.left ? 1 : 0);
    let dz = (this.dpadHeld.down ? 1 : 0) - (this.dpadHeld.up ? 1 : 0);
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) dx -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) dx += 1;
    if (this.keysDown.has('w') || this.keysDown.has('arrowup')) dz -= 1;
    if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) dz += 1;

    const leftAxes = this.leftHandEl?.nativeElement?.components?.['tracked-controls']?.controller?.gamepad?.axes;
    const rightAxes = this.rightHandEl?.nativeElement?.components?.['tracked-controls']?.controller?.gamepad?.axes;
    const leftStick = readXrThumbstick(leftAxes);
    const rightStick = readXrThumbstick(rightAxes);
    dx += leftStick.x + rightStick.x;
    dz += leftStick.y + rightStick.y;

    if (dx !== 0 || dz !== 0) {
      this.engine.movePlayer(dx, dz, dt);
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.fireCooldown <= 0 && this.snapshot().status === 'playing') {
      if (this.pointerHeld) {
        this.firePointerShot();
        this.fireCooldown = 0.16;
      } else if (this.keysDown.has(' ') || this.keysDown.has('f')) {
        this.fireCenterShot();
        this.fireCooldown = 0.16;
      } else if (this.leftTriggerHeld || this.rightTriggerHeld) {
        if (this.leftTriggerHeld) this.fireFromHand(this.leftHandEl?.nativeElement, 'left');
        if (this.rightTriggerHeld) this.fireFromHand(this.rightHandEl?.nativeElement, 'right');
        this.fireCooldown = 0.16;
      }
    }

    this.weaponAnim.step(dt);

    // In VR, hits and enemy aim use the real headset position so physical dodging works.
    const THREE = (window as unknown as { THREE?: ThreeLike }).THREE;
    const camObj3d = this.cameraEl?.nativeElement?.object3D;
    if (this.inVr() && THREE && camObj3d) {
      const head = camObj3d.getWorldPosition(new THREE.Vector3());
      this.engine.setHeadPosition({ x: head.x, y: head.y, z: head.z });
    } else {
      this.engine.setHeadPosition(null);
    }

    const events = this.engine.step(dt);
    this.handleEvents(events);

    const state = this.engine.getState();
    this.syncThreeObjects(state);

    const renderKey = [
      state.status,
      state.wave,
      state.score,
      state.combo,
      state.health,
      state.shotsFired,
      state.shotsHit,
      state.enemiesKilled,
      state.enemies.map((e) => `${e.id}:${e.isCharging ? 1 : 0}:${e.hitFlash > 0 ? 1 : 0}`).join(','),
      state.bullets.map((b) => b.id).join(','),
      state.explosions.length,
      state.hurtFlash > 0 ? state.hurtFlash.toFixed(1) : '0',
      state.waveBannerTimer > 0 ? 1 : 0,
    ].join('|');

    // Explosions animate by age, so keep re-rendering while any are alive.
    if (renderKey !== this.lastRenderKey || state.explosions.length > 0) {
      this.lastRenderKey = renderKey;
      this.snapshot.set(this.cloneState(state));
    }

    if ((state.status === 'gameover' || state.status === 'victory') && !this.submittedResult) {
      this.submittedResult = true;
      this.stopMusic();
      if (state.score > 0) {
        void this.gateway.submitScore('a-blast', state.score, state.wave).then(() => this.refreshLeaderboard());
      }
    }

    if (this.viewMode() === '2d') {
      this.draw2d(state);
    }
  }

  private syncThreeObjects(state: AblastState): void {
    const scene = this.sceneEl?.nativeElement;
    if (!scene || this.viewMode() !== '3d') return;
    // Player movement is not part of the render key, so move the rig directly every frame.
    this.playerRigEl?.nativeElement?.object3D?.position.set(state.playerX, 0, state.playerZ);
    for (const e of state.enemies) {
      const el = scene.querySelector(`[data-eid="${e.id}"]`) as AframeEntityLike | null;
      if (el?.object3D) {
        el.object3D.position.set(e.x, e.y, e.z);
        el.object3D.lookAt(state.playerX, 1.55, state.playerZ);
      }
    }
    for (const b of state.bullets) {
      const el = scene.querySelector(`[data-bid="${b.id}"]`) as AframeEntityLike | null;
      if (el?.object3D) {
        el.object3D.position.set(b.x, b.y, b.z);
        el.object3D.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
      }
    }

    this.applyBlasterPose('desktop', this.desktopGunEl?.nativeElement, this.desktopFlashEl?.nativeElement, 0.26, -0.24, -0.46);
    this.applyBlasterPose('left', this.leftGunEl?.nativeElement, this.leftFlashEl?.nativeElement, 0, 0, 0);
    this.applyBlasterPose('right', this.rightGunEl?.nativeElement, this.rightFlashEl?.nativeElement, 0, 0, 0);
  }

  private applyBlasterPose(
    slot: BlasterSlot,
    gunEl: AframeEntityLike | undefined,
    flashEl: AframeEntityLike | undefined,
    baseX: number,
    baseY: number,
    baseZ: number
  ): void {
    if (!gunEl?.object3D) return;
    const pose = this.weaponAnim.getPose(slot);
    const deg2rad = Math.PI / 180;
    if (slot === 'desktop') {
      gunEl.object3D.position.set(baseX + pose.offsetX, baseY + pose.offsetY, baseZ + pose.offsetZ);
    } else {
      // VR gun barrel points along (0, -0.8944, -0.4472), so recoil kicks opposite: (0, +0.8944, +0.4472).
      gunEl.object3D.position.set(
        baseX + pose.offsetX,
        baseY + pose.offsetY + pose.offsetZ * 0.8944,
        baseZ + pose.offsetZ * 0.4472
      );
    }
    gunEl.object3D.rotation.set(pose.pitchDeg * deg2rad, 0, pose.rollDeg * deg2rad);
    if (flashEl?.object3D) {
      flashEl.object3D.visible = pose.flashVisible;
      const s = pose.flashScale;
      flashEl.object3D.scale.set(s, s, s);
      flashEl.object3D.rotation.set(0, 0, pose.flashSpinRad);
    }
  }

  private handleEvents(events: AblastEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shoot') {
        this.playClip('/ablast/sounds/gun.ogg', 0.45);
      } else if (ev.type === 'enemy-shoot') {
        const sfx =
          ev.enemyType === 'boss'
            ? '/ablast/sounds/enemy3shoot.ogg'
            : ev.enemyType === 'heavy'
              ? '/ablast/sounds/enemy2shoot.ogg'
              : ev.enemyType === 'striker'
                ? '/ablast/sounds/enemy1shoot.ogg'
                : '/ablast/sounds/enemy0shoot.ogg';
        this.playClip(sfx, 0.4);
      } else if (ev.type === 'enemy-hit') {
        this.sound.playPaddleHit(1, 0, true);
      } else if (ev.type === 'bullet-intercept') {
        this.playClip('/ablast/sounds/hitbullet.ogg', 0.65);
      } else if (ev.type === 'enemy-kill') {
        const idx = Math.floor(Math.random() * 4);
        this.playClip(`/ablast/sounds/explosion${idx}.ogg`, 0.7);
      } else if (ev.type === 'wave-clear') {
        this.sound.playLineClear(2);
      } else if (ev.type === 'player-hit' || ev.type === 'gameover') {
        this.playClip('/ablast/sounds/hurt.ogg', 0.8);
      }
    }
  }

  private playClip(src: string, volume: number): void {
    if (!this.sound.sfxEnabled() || typeof Audio === 'undefined') return;
    try {
      const audio = new Audio(src);
      audio.volume = volume;
      void audio.play().catch(() => undefined);
    } catch {
      // ignore audio decode errors
    }
  }

  private startMusic(): void {
    if (typeof Audio === 'undefined') return;
    if (!this.bgMusic) {
      this.bgMusic = new Audio('/ablast/sounds/music.ogg');
      this.bgMusic.loop = true;
      this.bgMusic.volume = 0.25;
    }
    void this.bgMusic.play().catch(() => undefined);
  }

  private stopMusic(): void {
    if (this.bgMusic) {
      this.bgMusic.pause();
      this.bgMusic.currentTime = 0;
    }
  }

  private draw2d(state: AblastState): void {
    const canvas = this.arcadeCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = state.hurtFlash > 0 ? '#2b0916' : '#070914';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 245, 212, 0.14)';
    ctx.lineWidth = 1;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 28, h * 0.45);
      ctx.lineTo(w / 2 + i * 110, h);
      ctx.stroke();
    }

    const project = (x: number, y: number, z: number) => {
      const dz = Math.max(0.8, state.playerZ - z + 0.5);
      const scale = 360 / dz;
      return { sx: w / 2 + (x - state.playerX) * scale, sy: h * 0.56 - (y - 1.55) * scale, scale };
    };

    for (const e of state.enemies) {
      const p = project(e.x, e.y, e.z);
      const r = Math.max(8, e.radius * p.scale * 0.9);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (e.isCharging) {
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    for (const b of state.bullets) {
      const p = project(b.x, b.y, b.z);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(3, b.radius * p.scale * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    const rx = (this.reticleX() / 100) * w;
    const ry = (this.reticleY() / 100) * h;
    ctx.strokeStyle = this.targetLocked() ? '#ff4d6d' : '#24caff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  private async refreshLeaderboard(): Promise<void> {
    const rows = await this.gateway.getLeaderboard('a-blast');
    this.leaderboard.set(rows);
  }

  private cloneState(s: AblastState): AblastState {
    return {
      ...s,
      enemies: s.enemies.map((e) => ({ ...e })),
      bullets: s.bullets.map((b) => ({ ...b })),
      explosions: s.explosions.map((x) => ({ ...x })),
    };
  }
}
