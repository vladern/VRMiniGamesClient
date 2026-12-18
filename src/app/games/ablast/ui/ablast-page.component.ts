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
import { createStarfield, drawAblastFrame, type CanvasStar } from '../domain/ablast-canvas-renderer';
import { enemyHaloMaterial, enemyLook, explosionRings } from '../domain/ablast-visuals';
import { droneMotion, explosionSparks, popScale } from '../domain/ablast-motion';
import { edgeCue, findThreats, hitCueOpacity } from '../domain/ablast-threat';
import { type AblastWeaponId, weaponSpec } from '../domain/ablast-weapons';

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
    worldToLocal?(v: ThreeVector3): ThreeVector3;
  };
  components?: Record<
    string,
    {
      controller?: {
        gamepad?: {
          axes?: readonly number[];
          hapticActuators?: readonly { pulse?: (intensity: number, durationMs: number) => unknown }[];
        };
      };
    }
  >;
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
            <h1 class="mono title"><span class="title-glow">A-BLAST</span> <span class="badge">NEON ORBIT</span></h1>
            <p class="sub">
              Aim &amp; Hold/Click (or Space) to blast · WASD to dodge · Dual VR blasters in WebXR
            </p>
          </div>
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
          <button type="button" class="btn btn-primary" (click)="startOrRestart()">
            {{ snapshot().status === 'playing' ? 'Restart' : 'Start Wave' }}
          </button>
        </div>
      </header>

      <div class="hud-strip mono" aria-label="Game status">
        <div class="hud-cell">
          <span class="hud-lbl">WAVE</span>
          <strong>{{ snapshot().wave || 1 }}<small>/{{ snapshot().maxWaves }}@if (snapshot().status === 'playing') { · {{ snapshot().waveEnemiesLeft }} left }</small></strong>
        </div>
        <div class="hud-cell">
          <span class="hud-lbl">SCORE</span>
          <strong class="hud-score" [style.transform]="'scale(' + scorePop() + ')'">{{ snapshot().score }}</strong>
        </div>
        <div class="hud-cell">
          <span class="hud-lbl">COMBO</span>
          <strong [class.hot]="snapshot().combo > 1">x{{ Math.max(1, snapshot().combo) }}</strong>
        </div>
        <div class="hud-cell weapon-cell" [style.--weapon-color]="weaponColor()">
          <span class="hud-lbl">WEAPON</span>
          <strong>{{ weaponLabel() }}@if (snapshot().weaponTimer > 0) { <small>{{ Math.ceil(snapshot().weaponTimer) }}s</small> }</strong>
        </div>
        <div class="hud-cell hp-cell" [class.danger]="snapshot().health <= 2">
          <span class="hud-lbl">SHIELD {{ snapshot().health }}/{{ snapshot().maxHealth }}</span>
          <span class="hp-bar" aria-hidden="true">
            @for (on of hpSegments(); track $index) {
              <i [class.on]="on"></i>
            }
          </span>
        </div>
      </div>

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
                <!-- Neon Orbit: ComfyUI space panorama, seam placed behind the player -->
                <a-sky src="url(/ablast/sky-orbit.jpg)" [attr.rotation]="'0 ' + SKY_YAW + ' 0'"></a-sky>
                <a-light type="ambient" color="#4a5a86" intensity="0.6"></a-light>
                <a-entity light="type: hemisphere; color: #9fe8ff; groundColor: #1b1030; intensity: 0.85"></a-entity>
                <a-light type="directional" color="#ffffff" intensity="1.15" position="1 6 5"></a-light>
                <a-light type="directional" color="#00f5d4" intensity="0.9" position="0 4 -9"></a-light>
                <a-light type="point" color="#ff2e97" intensity="0.7" distance="16" position="-7 3 -8"></a-light>

                <!-- Orbital deck, railing and background arches (scripts/generate_ablast_arena.py) -->
                <a-entity gltf-model="url(/models/ablast/arena-deck.glb)"></a-entity>
                <a-entity position="0 -1.2 0" rotation="-90 0 0" geometry="primitive: ring; radiusInner: 0.95; radiusOuter: 1.15; segmentsTheta: 32" material="shader: flat; color: #00f5d4; side: double"></a-entity>
                <a-entity position="0 -2.2 0" geometry="primitive: cone; radiusTop: 0.7; radiusBottom: 0.05; height: 1.9; segmentsRadial: 16; openEnded: true" material="shader: flat; color: #38e8ff; transparent: true; opacity: 0.35; depthWrite: false; blending: additive; side: double"></a-entity>
                <a-entity gltf-model="url(/models/ablast/arena-rail.glb)"></a-entity>
                <!-- Canopy arches: feet land on the railing pillars at 202.5/337.5 deg and 22.5/157.5 deg -->
                <a-entity gltf-model="url(/models/ablast/arena-arch.glb)" position="0 0 -1.82" scale="0.488 0.488 0.488"></a-entity>
                <a-entity gltf-model="url(/models/ablast/arena-arch.glb)" position="0 0 1.82" scale="0.488 0.488 0.488"></a-entity>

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
                    <!-- Spider sense: edge arrows for incoming shots outside the view, red arc towards the last hit -->
                    <a-entity #threatCues>
                      @for (slot of THREAT_SLOTS; track slot) {
                        <a-entity [attr.data-threat]="slot" visible="false">
                          <a-entity
                            geometry="primitive: cone; radiusBottom: 0.022; radiusTop: 0.001; height: 0.05; segmentsRadial: 3"
                            material="shader: flat; color: #ff2e97; transparent: true; opacity: 0.9; depthTest: false; depthWrite: false"
                          ></a-entity>
                          <a-entity
                            position="0 -0.032 0"
                            geometry="primitive: plane; width: 0.03; height: 0.012"
                            material="shader: flat; color: #ffb703; transparent: true; opacity: 0.9; depthTest: false; depthWrite: false"
                          ></a-entity>
                        </a-entity>
                      }
                      <a-entity
                        #hitArc
                        position="0 0 -0.5"
                        visible="false"
                        geometry="primitive: ring; radiusInner: 0.19; radiusOuter: 0.23; thetaLength: 70; segmentsTheta: 16"
                        material="shader: flat; color: #ff4d6d; transparent: true; opacity: 0; side: double; depthTest: false; depthWrite: false"
                      ></a-entity>
                    </a-entity>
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
                      <a-entity line="start: 0 -0.18 -0.12; end: 0 -16.28 -8.17; color: #00f5d4; opacity: 0.82"></a-entity>
                      <a-entity #rightFlash position="0 -0.18 -0.12" rotation="-63.4 0 0" visible="false">
                        <a-cone radius-bottom="0.075" radius-top="0.005" height="0.28" rotation="-90 0 0" material="color: #00f5d4; emissive: #00f5d4; shader: flat; transparent: true; opacity: 0.92; depthWrite: false"></a-cone>
                        <a-ring radius-inner="0.025" radius-outer="0.11" material="color: #ffffff; emissive: #00f5d4; shader: flat; side: double; transparent: true; opacity: 0.95; depthWrite: false"></a-ring>
                      </a-entity>
                    </a-entity>
                  </a-entity>
                </a-entity>

                <!-- 3D In-VR HUD & Shoot-to-Start Target -->
                <a-entity [attr.position]="bossInfo() ? '0 3.7 -5.5' : '0 3.35 -5.5'">
                  <a-plane width="6.4" height="0.46" position="0 0 -0.02" material="shader: flat; color: #05070f; transparent: true; opacity: 0.62; depthWrite: false"></a-plane>
                  <a-plane width="6.4" height="0.018" position="0 0.23 -0.01" material="shader: flat; color: #00f5d4"></a-plane>
                  <a-plane width="6.4" height="0.018" position="0 -0.23 -0.01" material="shader: flat; color: #00f5d4"></a-plane>
                  <a-text [attr.value]="vrHudText()" align="center" color="#00f5d4" width="7"></a-text>
                  @if (snapshot().status !== 'playing') {
                    <a-text
                      position="0 -0.6 0"
                      [attr.value]="vrPromptText()"
                      align="center"
                      color="#ffb703"
                      width="6.5"
                    ></a-text>
                    <a-entity
                      gltf-model="url(/models/ablast/drone.glb)"
                      position="0 -1.7 -1.0"
                      [attr.rotation]="'0 ' + DRONE_YAW + ' 0'"
                      scale="1.3 1.3 1.3"
                    ></a-entity>
                  }
                </a-entity>

                <!-- Enemies (updated via object3D in tick) -->
                @for (enemy of snapshot().enemies; track enemy.id) {
                  <a-entity [attr.data-eid]="enemy.id" [attr.position]="enemy.x + ' ' + enemy.y + ' ' + enemy.z">
                    <a-entity [attr.data-epivot]="enemy.id">
                      <a-entity
                        [attr.gltf-model]="enemyModelUrl(enemy.type)"
                        [attr.rotation]="'0 ' + DRONE_YAW + ' 0'"
                        [attr.scale]="enemyScale(enemy)"
                      ></a-entity>
                      <a-entity [attr.data-eflame]="enemy.id" [attr.position]="enemy.radius > 1 ? '0 ' + -enemy.radius * 0.95 + ' -0.12' : '0 -0.42 -0.12'">
                        <a-entity rotation="180 0 0" geometry="primitive: cone; radiusBottom: 0.13; radiusTop: 0.01; height: 0.5; segmentsRadial: 10; openEnded: true" position="0 -0.25 0" [attr.material]="'shader: flat; color: ' + enemyAccent(enemy.type) + '; transparent: true; opacity: 0.75; depthWrite: false; blending: additive; side: double'"></a-entity>
                        <a-entity geometry="primitive: sphere; radius: 0.1; segmentsWidth: 8; segmentsHeight: 6" material="shader: flat; color: #ffffff; transparent: true; opacity: 0.9; depthWrite: false; blending: additive"></a-entity>
                      </a-entity>
                    </a-entity>
                    @if (enemy.invulnerable) {
                      <!-- Warden shield: gone as soon as its last node dies -->
                      <a-entity [attr.geometry]="'primitive: icosahedron; detail: 2; radius: ' + enemy.radius * 1.3" material="shader: flat; color: #9b5de5; transparent: true; opacity: 0.2; depthWrite: false; blending: additive"></a-entity>
                    }
                    @if (enemy.hitFlash > 0 || enemy.isCharging) {
                      <a-ring
                        [attr.radius-inner]="enemyHaloRadius(enemy)"
                        [attr.radius-outer]="enemyHaloRadius(enemy) * 1.19"
                        segments-theta="40"
                        [attr.material]="enemyHalo(enemy)"
                      ></a-ring>
                    }
                  </a-entity>
                }

                <!-- Weapon cores: spinning hologram crate, shoot to equip (updated via object3D in tick) -->
                @for (p of snapshot().pickups; track p.id) {
                  <a-entity [attr.data-pid]="p.id" [attr.position]="p.x + ' ' + p.y + ' ' + p.z">
                    <a-entity [attr.data-pspin]="p.id">
                      <a-entity geometry="primitive: octahedron; radius: 0.2" [attr.material]="'shader: flat; color: ' + pickupColor(p.weapon)"></a-entity>
                      <a-entity geometry="primitive: box; width: 0.52; height: 0.52; depth: 0.52" [attr.material]="'shader: flat; color: ' + pickupColor(p.weapon) + '; transparent: true; opacity: 0.22; depthWrite: false; blending: additive; side: double'"></a-entity>
                      <a-entity geometry="primitive: torus; radius: 0.42; radiusTubular: 0.018; segmentsRadial: 6; segmentsTubular: 36" rotation="90 0 0" [attr.material]="'shader: flat; color: ' + pickupColor(p.weapon) + '; transparent: true; opacity: 0.85; depthWrite: false; blending: additive'"></a-entity>
                    </a-entity>
                    <a-text [attr.value]="pickupLabel(p.weapon)" align="center" position="0 0.62 0" [attr.color]="pickupColor(p.weapon)" width="3.2" look-at="[camera]"></a-text>
                  </a-entity>
                }

                <!-- Bullets (updated via object3D in tick) -->
                @for (b of snapshot().bullets; track b.id) {
                  @if (b.fromPlayer) {
                    <!-- Cyan laser bolt: long axis on +Z, aimed along velocity by lookAt in syncThreeObjects -->
                    <a-entity
                      [attr.data-bid]="b.id"
                      [attr.position]="b.x + ' ' + b.y + ' ' + b.z"
                      [attr.rotation]="bulletRotationAttr(b)"
                    >
                      <a-entity [attr.geometry]="'primitive: cylinder; radius: ' + (b.pierce ? 0.05 : 0.03) + '; height: ' + (b.pierce ? 1.8 : 0.9) + '; segmentsRadial: 6'" rotation="90 0 0" material="shader: flat; color: #e9feff"></a-entity>
                      <a-entity [attr.geometry]="'primitive: cylinder; radius: ' + (b.pierce ? 0.16 : 0.1) + '; height: ' + (b.pierce ? 2 : 1.05) + '; segmentsRadial: 8; openEnded: true'" rotation="90 0 0" [attr.material]="'shader: flat; color: ' + boltGlow(b.color) + '; transparent: true; opacity: 0.5; depthWrite: false; blending: additive'"></a-entity>
                    </a-entity>
                  } @else {
                    <a-entity
                      [attr.data-bid]="b.id"
                      [attr.position]="b.x + ' ' + b.y + ' ' + b.z"
                      [attr.rotation]="bulletRotationAttr(b)"
                    >
                      <a-entity geometry="primitive: sphere; radius: 0.09; segmentsWidth: 10; segmentsHeight: 8" material="shader: flat; color: #fff1e0"></a-entity>
                      <a-entity geometry="primitive: sphere; radius: 0.22; segmentsWidth: 12; segmentsHeight: 8" material="shader: flat; color: #ff2e97; transparent: true; opacity: 0.55; depthWrite: false; blending: additive"></a-entity>
                      <a-entity position="0 0 -0.45" rotation="-90 0 0" geometry="primitive: cone; radiusBottom: 0.11; radiusTop: 0.005; height: 0.8; segmentsRadial: 10; openEnded: true" material="shader: flat; color: #ff7a1a; transparent: true; opacity: 0.32; depthWrite: false; blending: additive; side: double"></a-entity>
                    </a-entity>
                  }
                }

                <!-- Explosions: hot core ring + faster cyan shock ring -->
                @for (exp of snapshot().explosions; track exp.id) {
                  @let rings = explosionRings(exp.age, exp.maxAge, exp.scale);
                  <a-entity [attr.position]="exp.x + ' ' + exp.y + ' ' + exp.z">
                    <a-ring
                      [attr.radius-inner]="rings.core.radiusInner"
                      [attr.radius-outer]="rings.core.radiusOuter"
                      [attr.material]="'shader: flat; color: ' + exp.color + '; transparent: true; opacity: ' + rings.core.opacity + '; side: double; depthWrite: false; blending: additive'"
                    ></a-ring>
                    <a-ring
                      [attr.radius-inner]="rings.shock.radiusInner"
                      [attr.radius-outer]="rings.shock.radiusOuter"
                      segments-theta="48"
                      [attr.material]="'shader: flat; color: #00f5d4; transparent: true; opacity: ' + rings.shock.opacity + '; side: double; depthWrite: false; blending: additive'"
                    ></a-ring>
                    @for (sp of explosionSparks(exp.age, exp.maxAge, exp.scale, exp.id, reducedMotion ? 0 : 10); track $index) {
                      <a-entity
                        [attr.position]="sp.x + ' ' + sp.y + ' ' + sp.z"
                        [attr.geometry]="'primitive: sphere; radius: ' + sp.size + '; segmentsWidth: 6; segmentsHeight: 4'"
                        [attr.material]="'shader: flat; color: ' + ($index % 3 === 0 ? '#ffffff' : exp.color) + '; transparent: true; opacity: ' + sp.opacity + '; depthWrite: false; blending: additive'"
                      ></a-entity>
                    }
                  </a-entity>
                }
              </a-scene>

              <div
                class="crosshair"
                [class.locked]="targetLocked()"
                [style.left.%]="reticleX()"
                [style.top.%]="reticleY()"
                aria-hidden="true"
              >
                <span class="reticle-dot"></span>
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
                @if (snapshot().status === 'menu') {
                  <img class="overlay-cover" src="/games/a-blast-vr.jpg" alt="" width="1280" height="720" />
                }
                <h2 class="mono">
                  @if (snapshot().status === 'victory') {
                    SECTOR CLEARED!
                  } @else if (snapshot().status === 'gameover') {
                    SHIELDS DEPLETED
                  } @else {
                    A-BLAST · NEON ORBIT
                  }
                </h2>
                <p class="muted">
                  @if (snapshot().status === 'menu') {
                    Blast incoming cyber drone waves, shoot down enemy plasma fire, and dodge with WASD or VR thumbsticks.
                  } @else {
                    Final Score: <strong>{{ snapshot().score }}</strong> · Wave {{ snapshot().wave }} · Accuracy {{ accuracyPct() }}%
                  }
                </p>
                <button type="button" class="btn btn-primary launch" (click)="startOrRestart()">
                  {{ snapshot().status === 'menu' ? 'Launch Wave 1' : 'Play Again' }}
                </button>
              </div>
            </div>
          } @else if (snapshot().waveBannerTimer > 0) {
            <div class="wave-banner mono">WAVE {{ snapshot().wave }}</div>
          }
          @if (bossInfo(); as boss) {
            <div class="boss-bar mono" [class.shielded]="boss.shielded">
              <span>{{ boss.name }}@if (boss.shielded) { · SHIELDED }</span>
              <i [style.width.%]="boss.pct"></i>
            </div>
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
                  <span class="mono score">{{ row.score }} pts · W{{ row.level }}</span>
                </li>
              }
            </ol>
          }
        </aside>
      </div>
    </div>
  `,
  styles: [`
    :host { --ab-cyan: #00f5d4; --ab-laser: #38e8ff; --ab-amber: #ffb703; --ab-orange: #ff7a1a; --ab-magenta: #ff2e97; --ab-danger: #ff4d6d; --ab-glass: rgba(8, 12, 24, 0.78); --ab-line: rgba(0, 245, 212, 0.28); }
    .game-shell { max-width: 1280px; margin: 0 auto; padding: 1rem 1.25rem 2rem; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.85rem; }
    .left-group { display: flex; align-items: center; gap: 0.9rem; }
    .title { margin: 0; font-size: 1.5rem; letter-spacing: 0.12em; display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .title-glow { background: linear-gradient(90deg, #e9feff 0%, var(--ab-cyan) 55%, var(--ab-laser) 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 10px rgba(0, 245, 212, 0.45)); }
    .badge { font-size: 0.64rem; letter-spacing: 0.14em; color: var(--ab-cyan); border: 1px solid var(--ab-line); background: rgba(0, 245, 212, 0.08); padding: 0.18rem 0.5rem; border-radius: 6px; }
    .sub { margin: 0.25rem 0 0; color: var(--text-muted); font-size: 0.82rem; }
    .actions { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
    .hud-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.6rem; margin-bottom: 0.9rem; }
    @media (max-width: 680px) { .hud-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .hud-cell { position: relative; display: flex; flex-direction: column; gap: 0.2rem; padding: 0.55rem 0.85rem; background: var(--ab-glass); border: 1px solid var(--ab-line); border-radius: 12px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 0 18px rgba(0, 245, 212, 0.06); overflow: hidden; }
    .hud-cell::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--ab-cyan); box-shadow: 0 0 10px var(--ab-cyan); }
    .hud-lbl { font-size: 0.64rem; letter-spacing: 0.14em; color: var(--text-muted); }
    .hud-cell strong { font-size: 1.2rem; color: #e9feff; font-variant-numeric: tabular-nums; }
    .hud-cell strong small { font-size: 0.75rem; color: var(--text-muted); }
    .hud-score { color: var(--ab-cyan) !important; text-shadow: 0 0 12px rgba(0, 245, 212, 0.55); }
    .boss-bar { position: absolute; top: 3.4rem; left: 50%; transform: translateX(-50%); width: min(60%, 420px); padding: 0.3rem 0.6rem 0.5rem; background: rgba(5, 7, 15, 0.8); border: 1px solid #9b5de5; border-radius: 10px; color: #e9e3ff; font-size: 0.72rem; letter-spacing: 0.16em; pointer-events: none; z-index: 3; }
    .boss-bar i { display: block; height: 6px; margin-top: 0.3rem; background: #9b5de5; box-shadow: 0 0 10px #9b5de5; border-radius: 3px; }
    .boss-bar.shielded i { background: #6c7a96; box-shadow: none; }
    .weapon-cell::before { background: var(--weapon-color, var(--ab-cyan)); box-shadow: 0 0 10px var(--weapon-color, var(--ab-cyan)); }
    .weapon-cell strong { color: var(--weapon-color, #e9feff); text-shadow: 0 0 12px var(--weapon-color, transparent); }
    .hud-cell strong.hot { color: var(--ab-amber); text-shadow: 0 0 12px rgba(255, 183, 3, 0.55); }
    .hp-bar { display: flex; gap: 4px; margin-top: 0.3rem; }
    .hp-bar i { flex: 1; height: 8px; border-radius: 2px; background: rgba(255, 255, 255, 0.07); transform: skewX(-18deg); }
    .hp-bar i.on { background: linear-gradient(90deg, var(--ab-cyan), var(--ab-laser)); box-shadow: 0 0 8px rgba(0, 245, 212, 0.6); }
    .hp-cell.danger { border-color: rgba(255, 77, 109, 0.55); }
    .hp-cell.danger::before { background: var(--ab-danger); box-shadow: 0 0 10px var(--ab-danger); }
    .hp-cell.danger .hp-bar i.on { background: var(--ab-danger); box-shadow: 0 0 8px rgba(255, 77, 109, 0.7); }
    .arena-grid { display: grid; grid-template-columns: 1fr 290px; gap: 1.1rem; align-items: start; }
    @media (max-width: 960px) { .arena-grid { grid-template-columns: 1fr; } }
    .stage-card { position: relative; padding: 0; overflow: hidden; min-height: 500px; border-color: var(--ab-line); box-shadow: 0 0 0 1px rgba(0, 245, 212, 0.08), 0 0 42px rgba(0, 245, 212, 0.12), 0 24px 60px rgba(0, 0, 0, 0.45); }
    .stage-card::before, .stage-card::after { content: ''; position: absolute; width: 26px; height: 26px; border: 2px solid var(--ab-cyan); z-index: 5; pointer-events: none; filter: drop-shadow(0 0 6px var(--ab-cyan)); }
    .stage-card::before { top: 10px; left: 10px; border-right: none; border-bottom: none; border-top-left-radius: 6px; }
    .stage-card::after { bottom: 10px; right: 10px; border-left: none; border-top: none; border-bottom-right-radius: 6px; }
    .vr-wrap, .canvas-wrap { position: relative; width: 100%; height: 520px; background: #05070f; cursor: crosshair; overflow: hidden; }
    a-scene, .vr-scene, .arcade-canvas { position: relative; width: 100%; height: 520px; display: block; overflow: hidden; }
    .crosshair { position: absolute; width: 30px; height: 30px; transform: translate(-50%, -50%); border: 2px solid var(--ab-cyan); border-radius: 50%; pointer-events: none; box-shadow: 0 0 10px rgba(0, 245, 212, 0.7), inset 0 0 6px rgba(0, 245, 212, 0.5); transition: transform 0.08s ease, border-color 0.08s ease, box-shadow 0.08s ease; }
    .crosshair::before, .crosshair::after { content: ''; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); --tick: var(--ab-cyan); }
    .crosshair::before { width: 46px; height: 2px; background: linear-gradient(90deg, var(--tick) 0 20%, transparent 20% 80%, var(--tick) 80% 100%); }
    .crosshair::after { width: 2px; height: 46px; background: linear-gradient(180deg, var(--tick) 0 20%, transparent 20% 80%, var(--tick) 80% 100%); }
    .reticle-dot { position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; border-radius: 50%; background: #e9feff; transform: translate(-50%, -50%); }
    .crosshair.locked { border-color: var(--ab-danger); box-shadow: 0 0 12px rgba(255, 77, 109, 0.8), inset 0 0 6px rgba(255, 77, 109, 0.5); transform: translate(-50%, -50%) scale(0.82); }
    .crosshair.locked::before, .crosshair.locked::after { --tick: var(--ab-danger); }
    .overlay { position: absolute; inset: 0; display: grid; place-items: center; background: radial-gradient(ellipse at center, rgba(5, 7, 15, 0.35) 0%, rgba(5, 7, 15, 0.82) 75%); backdrop-filter: blur(3px); z-index: 4; padding: 1rem; }
    .overlay-card { text-align: center; padding: 0 0 1.4rem; background: rgba(8, 12, 24, 0.9); border: 1px solid var(--ab-line); border-radius: 16px; max-width: 440px; width: 100%; overflow: hidden; box-shadow: 0 0 40px rgba(0, 245, 212, 0.18); }
    .overlay-card > :not(.overlay-cover) { margin-left: 1.6rem; margin-right: 1.6rem; }
    .overlay-cover { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-bottom: 1px solid var(--ab-line); margin-bottom: 1rem; }
    .overlay-card h2 { margin: 1.2rem 1.6rem 0.5rem; letter-spacing: 0.1em; color: var(--ab-cyan); text-shadow: 0 0 14px rgba(0, 245, 212, 0.55); }
    .overlay-cover + h2 { margin-top: 0; }
    .launch { min-width: 200px; min-height: 44px; letter-spacing: 0.06em; }
    .wave-banner { position: absolute; top: 1rem; left: 50%; transform: translateX(-50%); background: rgba(5, 7, 15, 0.85); border: 1px solid var(--ab-cyan); color: var(--ab-cyan); padding: 0.45rem 1.4rem; border-radius: 999px; font-size: 1rem; letter-spacing: 0.2em; pointer-events: none; z-index: 3; box-shadow: 0 0 22px rgba(0, 245, 212, 0.4); text-shadow: 0 0 10px rgba(0, 245, 212, 0.7); animation: banner-in 0.35s ease-out; }
    @keyframes banner-in { from { opacity: 0; transform: translate(-50%, -8px) scale(0.92); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }
    @media (prefers-reduced-motion: reduce) { .wave-banner { animation: none; } .crosshair { transition: none; } }
    .side-panel { padding: 1.1rem; border-color: var(--ab-line); }
    .side-panel h3 { margin: 0 0 0.75rem; font-size: 0.8rem; letter-spacing: 0.16em; color: var(--ab-cyan); padding-bottom: 0.45rem; border-bottom: 1px solid var(--ab-line); }
    .board-title { margin-top: 1.25rem !important; }
    .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.55rem; }
    .stat-grid div { background: rgba(0, 245, 212, 0.04); border: 1px solid rgba(0, 245, 212, 0.12); border-radius: 10px; padding: 0.55rem 0.65rem; display: flex; flex-direction: column; gap: 0.2rem; }
    .stat-grid strong { color: #e9feff; font-size: 1.05rem; font-variant-numeric: tabular-nums; }
    .lbl { font-size: 0.64rem; letter-spacing: 0.12em; color: var(--text-muted); }
    .board-list { margin: 0; padding-left: 1.3rem; display: flex; flex-direction: column; gap: 0.5rem; font-size: 0.88rem; }
    .board-list li { display: flex; justify-content: space-between; gap: 0.5rem; }
    .board-list li::marker { color: var(--ab-cyan); }
    .score { color: var(--ab-cyan); }
    .muted { color: var(--text-muted); font-size: 0.85rem; }
  `],
})
export class AblastPageComponent implements AfterViewInit, OnDestroy {
  readonly Math = Math;
  readonly explosionRings = explosionRings;
  /** Yaw of the sky sphere: puts the galaxy + planet rim ahead and the panorama seam behind the player. */
  readonly SKY_YAW = -90;
  /** Yaw applied to the image-to-3D drone meshes so their face points down the parent's +Z (lookAt) axis. */
  readonly DRONE_YAW = 0;
  readonly explosionSparks = explosionSparks;
  readonly reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly droneSpawnS = new Map<number, number>();
  readonly THREAT_SLOTS = [0, 1, 2, 3];
  private readonly warnedThreats = new Set<number>();
  private lastHitFrom: { x: number; y: number; z: number } | null = null;
  private lastHitS = -10;
  private lastScore = 0;
  private scoreChangedS = -1;
  readonly sound = inject(SoundService);
  private readonly gateway = inject(GraphqlGateway);
  private readonly engine = new AblastEngine();
  private readonly weaponAnim = new AblastWeaponAnimator();

  @ViewChild('sceneEl') sceneEl?: ElementRef<AframeEntityLike>;
  @ViewChild('cameraEl') cameraEl?: ElementRef<AframeEntityLike>;
  @ViewChild('threatCues') threatCuesEl?: ElementRef<AframeEntityLike>;
  @ViewChild('hitArc') hitArcEl?: ElementRef<AframeEntityLike>;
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
  readonly hpSegments = computed(() => {
    const s = this.snapshot();
    return Array.from({ length: s.maxHealth }, (_, i) => i < s.health);
  });

  readonly playerRigPos = computed(() => {
    const s = this.snapshot();
    return `${s.playerX.toFixed(3)} 0 ${s.playerZ.toFixed(3)}`;
  });

  readonly vrHudText = computed(() => {
    const s = this.snapshot();
    const weapon = s.weaponTimer > 0 ? `  |  ${weaponSpec(s.weapon).label} ${Math.ceil(s.weaponTimer)}s` : '';
    const boss = this.bossInfo();
    if (boss) return `${boss.name} ${Math.ceil(boss.pct)}%${boss.shielded ? ' SHIELDED' : ''}  |  SCORE ${s.score}  |  HP ${s.health}/${s.maxHealth}${weapon}`;
    return `WAVE ${s.wave || 1}/${s.maxWaves}  |  LEFT ${s.waveEnemiesLeft}  |  SCORE ${s.score}  |  HP ${s.health}/${s.maxHealth}${weapon}`;
  });

  readonly vrPromptText = computed(() => {
    const st = this.snapshot().status;
    if (st === 'victory') return 'SECTOR CLEARED! PULL TRIGGER TO PLAY AGAIN';
    if (st === 'gameover') return 'SHIELDS DEPLETED! PULL TRIGGER TO RETRY';
    return 'PULL TRIGGER TO LAUNCH WAVE 1';
  });

  readonly bossInfo = computed(() => {
    const boss = this.snapshot().enemies.find((e) => e.type === 'warden' || e.type === 'hive');
    if (!boss) return null;
    return {
      name: boss.type === 'warden' ? 'WARDEN' : 'HIVE MOTHER',
      pct: Math.max(0, (boss.hp / boss.maxHp) * 100),
      shielded: !!boss.invulnerable,
    };
  });

  readonly weaponLabel = computed(() => weaponSpec(this.snapshot().weapon).label);
  readonly weaponColor = computed(() => weaponSpec(this.snapshot().weapon).color);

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
  private stars: CanvasStar[] = [];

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
    this.fireCooldown = this.engine.fireCooldown();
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
        this.fireCooldown = this.engine.fireCooldown();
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
    this.tintMuzzleFlashes('pulse');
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
    this.fireCooldown = this.engine.fireCooldown();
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

    for (const p of state.pickups) {
      const vx = p.x - origin.x;
      const vy = p.y - origin.y;
      const vz = p.z - origin.z;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj <= 0.5) continue;
      const perp = Math.hypot(p.x - (origin.x + dx * proj), p.y - (origin.y + dy * proj), p.z - (origin.z + dz * proj));
      if (perp <= p.radius * 1.6 && proj < bestT) {
        bestT = proj;
        bestTarget = { x: p.x, y: p.y, z: p.z };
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
    return enemyLook(type).model;
  }

  enemyHalo(enemy: AblastEnemy): string {
    return enemyHaloMaterial(enemy);
  }

  /** Keeps the original 0.62 m ring on drones and grows it so it is not hidden inside a boss. */
  enemyHaloRadius(enemy: AblastEnemy): number {
    return Math.max(0.62, enemy.radius * 1.1);
  }

  enemyScale(enemy: AblastEnemy): string {
    const s = enemyLook(enemy.type).scale;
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
        this.fireCooldown = this.engine.fireCooldown();
      } else if (this.keysDown.has(' ') || this.keysDown.has('f')) {
        this.fireCenterShot();
        this.fireCooldown = this.engine.fireCooldown();
      } else if (this.leftTriggerHeld || this.rightTriggerHeld) {
        if (this.leftTriggerHeld) this.fireFromHand(this.leftHandEl?.nativeElement, 'left');
        if (this.rightTriggerHeld) this.fireFromHand(this.rightHandEl?.nativeElement, 'right');
        this.fireCooldown = this.engine.fireCooldown();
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
    this.updateSpiderSense(state);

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
      state.pickups.map((p) => p.id).join(','),
      state.enemies.filter((e) => e.type === 'warden' || e.type === 'hive').map((e) => `${e.hp}:${e.invulnerable ? 1 : 0}`).join(','),
      state.weapon,
      Math.ceil(state.weaponTimer),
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
    const nowS = performance.now() / 1000;
    for (const e of state.enemies) {
      const el = scene.querySelector(`[data-eid="${e.id}"]`) as AframeEntityLike | null;
      if (el?.object3D) {
        el.object3D.position.set(e.x, e.y, e.z);
        el.object3D.lookAt(state.playerX, 1.55, state.playerZ);
      }
      this.animateDrone(scene, e, nowS);
    }
    for (const id of [...this.droneSpawnS.keys()]) {
      if (!state.enemies.some((e) => e.id === id)) this.droneSpawnS.delete(id);
    }
    for (const p of state.pickups) {
      const el = scene.querySelector(`[data-pid="${p.id}"]`) as AframeEntityLike | null;
      el?.object3D?.position.set(p.x, p.y + (this.reducedMotion ? 0 : Math.sin(nowS * 2.4 + p.id) * 0.08), p.z);
      const spin = scene.querySelector(`[data-pspin="${p.id}"]`) as AframeEntityLike | null;
      if (spin?.object3D && !this.reducedMotion) spin.object3D.rotation.set(nowS * 0.7, nowS * 1.6, 0);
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

  scorePop(): number {
    const nowS = performance.now() / 1000;
    const score = this.snapshot().score;
    if (score !== this.lastScore) {
      this.lastScore = score;
      this.scoreChangedS = nowS;
    }
    return popScale(this.scoreChangedS < 0 ? -1 : nowS - this.scoreChangedS, this.reducedMotion);
  }

  enemyAccent(type: AblastEnemy['type']): string {
    return enemyLook(type).accent;
  }

  pickupColor(weapon: AblastWeaponId): string {
    return weaponSpec(weapon).color;
  }

  pickupLabel(weapon: AblastWeaponId): string {
    return weaponSpec(weapon).label;
  }

  /** Default pulse bolts keep their original laser cyan glow; other weapons glow in their colour. */
  boltGlow(color: string): string {
    return color === weaponSpec('pulse').color ? '#38e8ff' : color;
  }

  /** Tints the muzzle flash cones with the equipped weapon colour. */
  private tintMuzzleFlashes(weapon: AblastWeaponId): void {
    const color = weapon === 'pulse' ? null : weaponSpec(weapon).color;
    const flashes = [
      [this.desktopFlashEl?.nativeElement, '#24caff'],
      [this.leftFlashEl?.nativeElement, '#00f5d4'],
      [this.rightFlashEl?.nativeElement, '#00f5d4'],
    ] as const;
    for (const [el, base] of flashes) {
      const c = color ?? base;
      el?.querySelector('a-cone')?.setAttribute('material', `color: ${c}; emissive: ${c}; shader: flat; transparent: true; opacity: 0.92; depthWrite: false`);
    }
  }

  /**
   * Spider sense: warn about enemy shots that will pass near the head, especially those
   * coming from outside the view, and show where the last hit came from.
   */
  private updateSpiderSense(state: AblastState): void {
    const THREE = (window as unknown as { THREE?: ThreeLike }).THREE;
    const cam = this.cameraEl?.nativeElement?.object3D;
    const cues = this.threatCuesEl?.nativeElement;
    if (!THREE || !cam?.worldToLocal || !cues || this.viewMode() !== '3d') return;
    const head = cam.getWorldPosition(new THREE.Vector3());
    const playing = state.status === 'playing';
    const threats = playing ? findThreats(state.bullets, { x: head.x, y: head.y, z: head.z }) : [];
    // Keep arrows for anything outside a ~70 deg cone, so near-edge shots still get a cue.
    const tanHalf = Math.tan((35 * Math.PI) / 180);
    const nowS = performance.now() / 1000;
    let slot = 0;
    for (const t of threats) {
      const b = state.bullets.find((x) => x.id === t.id);
      if (!b) continue;
      const local = cam.worldToLocal(new THREE.Vector3(b.x, b.y, b.z));
      const cue = edgeCue({ x: local.x, y: local.y, z: local.z }, tanHalf * 1.25, tanHalf);
      if (!this.warnedThreats.has(t.id)) {
        this.warnedThreats.add(t.id);
        if (!cue.inView || t.urgency > 0.75) {
          this.sound.playThreatWarning(cue.side, t.urgency);
          this.pulseHand(cue.side < 0 ? 'left' : 'right', 0.25 + 0.55 * t.urgency, 45 + 60 * t.urgency);
        }
      }
      if (cue.inView || slot >= this.THREAT_SLOTS.length) continue;
      const el = cues.querySelector(`[data-threat="${slot}"]`) as AframeEntityLike | null;
      slot++;
      if (!el?.object3D) continue;
      const r = 0.2;
      el.object3D.visible = true;
      el.object3D.position.set(Math.cos(cue.angle) * r, Math.sin(cue.angle) * r, -0.5);
      el.object3D.rotation.set(0, 0, cue.angle - Math.PI / 2);
      const pulse = this.reducedMotion ? 1 : 1 + 0.25 * Math.sin(nowS * (10 + 14 * t.urgency));
      const sc = (0.8 + 0.7 * t.urgency) * pulse;
      el.object3D.scale.set(sc, sc, sc);
    }
    for (let i = slot; i < this.THREAT_SLOTS.length; i++) {
      const el = cues.querySelector(`[data-threat="${i}"]`) as AframeEntityLike | null;
      if (el?.object3D) el.object3D.visible = false;
    }
    for (const id of [...this.warnedThreats]) {
      if (!state.bullets.some((b) => b.id === id)) this.warnedThreats.delete(id);
    }

    const arc = this.hitArcEl?.nativeElement;
    const opacity = playing || state.status === 'gameover' ? hitCueOpacity(nowS - this.lastHitS) : 0;
    if (arc?.object3D) {
      arc.object3D.visible = opacity > 0 && !!this.lastHitFrom;
      if (arc.object3D.visible && this.lastHitFrom) {
        const from = this.lastHitFrom;
        const local = cam.worldToLocal(new THREE.Vector3(from.x, from.y, from.z));
        const cue = edgeCue({ x: local.x, y: local.y, z: local.z }, 0, 0);
        // Ring thetaLength is 70 deg starting at +X; centre it on the hit direction.
        arc.object3D.rotation.set(0, 0, cue.angle - (35 * Math.PI) / 180);
        arc.setAttribute(
          'material',
          `shader: flat; color: #ff4d6d; transparent: true; opacity: ${opacity}; side: double; depthTest: false; depthWrite: false`,
        );
      }
    }
  }

  private pulseHand(hand: 'left' | 'right', intensity: number, durationMs: number): void {
    if (!this.inVr()) return;
    const el = (hand === 'left' ? this.leftHandEl : this.rightHandEl)?.nativeElement;
    const actuator = el?.components?.['meta-touch-controls']?.controller?.gamepad?.hapticActuators?.[0];
    try {
      void actuator?.pulse?.(Math.min(1, intensity), durationMs);
    } catch {
      // Haptics are a nice-to-have; some runtimes reject pulses while the page is not focused.
    }
  }

  private animateDrone(scene: HTMLElement, e: AblastEnemy, nowS: number): void {
    if (!this.droneSpawnS.has(e.id)) this.droneSpawnS.set(e.id, nowS);
    const pivot = scene.querySelector(`[data-epivot="${e.id}"]`) as AframeEntityLike | null;
    if (!pivot?.object3D) return;
    const m = droneMotion({
      id: e.id,
      timeS: nowS,
      spawnAgeS: nowS - (this.droneSpawnS.get(e.id) ?? nowS),
      vx: e.vx,
      vy: e.vy,
      hitFlash: e.hitFlash,
      isCharging: e.isCharging,
      reducedMotion: this.reducedMotion,
    });
    const deg = Math.PI / 180;
    pivot.object3D.position.set(m.shakeX, m.bobY, 0);
    pivot.object3D.rotation.set(m.pitchDeg * deg, 0, m.rollDeg * deg);
    const s = Math.max(0.001, m.scale);
    pivot.object3D.scale.set(s, s, s);
    const flame = scene.querySelector(`[data-eflame="${e.id}"]`) as AframeEntityLike | null;
    flame?.object3D?.scale.set(1, m.flameScale, 1);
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
          ev.enemyType === 'warden' || ev.enemyType === 'hive'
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
      } else if (ev.type === 'boss-deflect') {
        this.playClip('/ablast/sounds/hitbullet.ogg', 0.3);
      } else if (ev.type === 'boss-phase') {
        this.sound.playLineClear(4);
      } else if (ev.type === 'boss-kill') {
        this.playClip('/ablast/sounds/explosion0.ogg', 0.9);
        this.sound.playLineClear(4);
        this.pulseHand('left', 1, 300);
        this.pulseHand('right', 1, 300);
      } else if (ev.type === 'pickup' && ev.weapon) {
        this.sound.playLineClear(3);
        this.tintMuzzleFlashes(ev.weapon);
        this.pulseHand('left', 0.5, 80);
        this.pulseHand('right', 0.5, 80);
      } else if (ev.type === 'weapon-expire') {
        this.sound.playRotate();
        this.tintMuzzleFlashes('pulse');
      } else if (ev.type === 'wave-clear') {
        this.sound.playLineClear(2);
      } else if (ev.type === 'player-hit' || ev.type === 'gameover') {
        this.playClip('/ablast/sounds/hurt.ogg', 0.8);
        if (ev.from) {
          this.lastHitFrom = ev.from;
          this.lastHitS = performance.now() / 1000;
        }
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
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (this.stars.length === 0) this.stars = createStarfield(140, canvas.width, canvas.height);
    drawAblastFrame(ctx, state, this.stars, {
      x: (this.reticleX() / 100) * canvas.width,
      y: (this.reticleY() / 100) * canvas.height,
      locked: this.targetLocked(),
    });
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
      pickups: s.pickups.map((p) => ({ ...p })),
      explosions: s.explosions.map((x) => ({ ...x })),
    };
  }
}
