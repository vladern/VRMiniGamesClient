import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  computed,
  effect,
  inject,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ensureArcadeModelTintComponent } from '../../../../shared/aframe/aframe-model-tint.helper';
import { LeaderboardFinder } from '../../../../../shared/application/scores/leaderboard-finder';
import { ScoreSubmitter } from '../../../../../shared/application/scores/score-submitter';
import { MatchSession } from '../../../../../shared/application/match/match-session';
import { SOUND_PLAYER } from '../../../../../shared/di/sound-player.token';
import { RoomSocialPanelComponent } from '../../../../shared/room-social-panel/room-social-panel.component';
import {
  GameboyShellComponent,
  type GameboyDpadEvent,
  prefersHandheldLayout,
} from '../../../../shared/gameboy-shell/gameboy-shell.component';
import type { ScoreEntry } from '../../../../../shared/domain/score/score';
import {
  BALL_SIZE,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PONG_HEIGHT,
  PONG_WIDTH,
  PongEngine,
  type PongAiDifficulty,
  type PongMode,
  WIN_SCORE,
} from '../domain/pong.engine';
import {
  BALL_R,
  PADDLE_DEPTH,
  PADDLE_HOME_INSET,
  PADDLE_LEN,
  TABLE_HALF_L,
  TABLE_HALF_W,
  TablePongEngine,
  type TablePongEvent,
  type TablePongInput,
  type TablePongSnapshot,
  WIN_SCORE_TABLE,
} from '../domain/table-pong.engine';
import {
  DEFAULT_TABLE_TOP_Y,
  TABLE_CENTER_Z,
  type TableCameraPose,
  handToTable,
  projectPointerToTable,
  resolvePongBallPalette,
  slideHandIntoZone,
  tableTopFromHand,
} from './scene/pong-vr-model.helper';
import { ROBOT_GRIP_HEIGHT, ROBOT_HAND_X, solveRobotArm } from './scene/volley-robot-arm';
import { ensureVolleyArenaComponents } from './scene/volley-arena.aframe';

interface ThreeVector3 {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): void;
}

interface XrGamepadLike {
  axes?: readonly number[];
  buttons?: readonly { pressed: boolean }[];
  hapticActuators?: readonly { pulse?: (intensity: number, durationMs: number) => Promise<boolean> }[];
}

interface XrInputSourceLike {
  handedness?: string;
  gamepad?: XrGamepadLike;
  gripSpace?: unknown;
}

interface XrPoseLike {
  transform: { position: { x: number; y: number; z: number } };
}

interface XrFrameLike {
  getPose?: (space: unknown, baseSpace: unknown) => XrPoseLike | null | undefined;
}

interface XrSessionLike {
  inputSources?: Iterable<XrInputSourceLike>;
  requestAnimationFrame?: (callback: (time: number, frame?: XrFrameLike) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

interface ThreeObjectLike {
  rotation: { x: number };
  getObjectByName?: (name: string) => ThreeObjectLike | undefined;
}

interface AFrameEntity extends HTMLElement {
  is?: (state: string) => boolean;
  canvas?: HTMLCanvasElement;
  renderer?: {
    xr?: {
      isPresenting?: boolean;
      getSession?: () => XrSessionLike | null;
      getReferenceSpace?: () => unknown;
    };
  };
  object3D?: {
    position: ThreeVector3;
    rotation?: ThreeVector3;
    scale: ThreeVector3;
    visible: boolean;
    getWorldPosition?: (target: ThreeVector3) => ThreeVector3;
    getWorldDirection?: (target: ThreeVector3) => ThreeVector3;
  };
  components?: {
    raycaster?: {
      intersections?: unknown[];
      raycaster?: { ray?: { origin: ThreeVector3; direction: ThreeVector3 } };
      getIntersection?: (el: HTMLElement) => { point: { x: number; y: number; z: number } } | null;
    };
  };
}

function ensureResponsiveViewportMeta(): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && meta.getAttribute('content') !== 'width=device-width, initial-scale=1') {
    meta.setAttribute('content', 'width=device-width, initial-scale=1');
  }
}

@Component({
  selector: 'vrmg-pong-page',
  standalone: true,
  imports: [RouterLink, FormsModule, GameboyShellComponent, RoomSocialPanelComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <a routerLink="/" class="back-link mono">← Back to Arcade Hub</a>
          <h1>Cyber Volley <span class="vr-tag mono">VR Table + 2D Classic</span></h1>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="btn"
            [class.btn-primary]="viewMode() === 'vr'"
            [class.btn-ghost]="viewMode() !== 'vr'"
            (click)="setViewMode('vr', $event)"
          >
            VR Table
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-primary]="viewMode() === '2d'"
            [class.btn-ghost]="viewMode() !== '2d'"
            (click)="setViewMode('2d', $event)"
          >
            2D Classic
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-pink]="mode() === 'ai'"
            [class.btn-ghost]="mode() !== 'ai'"
            (click)="setMode('ai', $event)"
          >
            1P vs AI
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-primary]="mode() === '2p'"
            [class.btn-ghost]="mode() !== '2p'"
            (click)="setMode('2p', $event)"
          >
            2P Local
          </button>
          @if (mode() === 'ai' && !mp.role()) {
            <span class="diff-group mono" role="group" aria-label="AI Difficulty">
              <button type="button" class="btn btn-sm" [class.btn-primary]="aiDifficulty() === 'chill'" [class.btn-ghost]="aiDifficulty() !== 'chill'" (click)="setDifficulty('chill', $event)">Chill</button>
              <button type="button" class="btn btn-sm" [class.btn-primary]="aiDifficulty() === 'arcade'" [class.btn-ghost]="aiDifficulty() !== 'arcade'" (click)="setDifficulty('arcade', $event)">Arcade</button>
              <button type="button" class="btn btn-sm" [class.btn-primary]="aiDifficulty() === 'pro'" [class.btn-ghost]="aiDifficulty() !== 'pro'" (click)="setDifficulty('pro', $event)">Pro</button>
            </span>
          }
          <button type="button" class="btn btn-ghost" (click)="togglePause($event)">
            {{ paused() ? 'Resume' : 'Pause' }}
          </button>
          <button type="button" class="btn btn-ghost" (click)="restart($event)">Reset</button>
        </div>
      </div>

      <div class="online-bar card mono">
        @if (mp.status() === 'idle') {
          <span class="online-title">ONLINE 2P</span>
          <button type="button" class="btn btn-primary btn-sm" (click)="hostOnlineRoom($event)">+ Host Online</button>
          <input
            type="text"
            [(ngModel)]="roomCodeInput"
            (keydown.enter)="joinOnlineRoom($event)"
            placeholder="Room code (ROOM-XXXX)"
            class="online-input mono"
          />
          <button type="button" class="btn btn-pink btn-sm" (click)="joinOnlineRoom($event)">Join</button>
          @if (mp.error()) {
            <span class="online-err">{{ mp.error() }}</span>
          }
        } @else {
          <span class="online-pill cyan">{{ mp.roomId() }}</span>
          <span>{{ mp.role() === 'host' ? 'HOST' : 'GUEST' }} · {{ mp.transport().toUpperCase() }}</span>
          @if (mp.roomExpired()) {
            <span class="amber">Room expired</span>
          } @else if (mp.status() === 'waiting') {
            <span class="amber">Waiting for opponent...</span>
            <button type="button" class="btn btn-primary btn-sm" (click)="copyInviteLink($event)">
              {{ copiedInvite() ? 'Copied!' : 'Copy Invite' }}
            </button>
          } @else {
            <span>VS <strong class="pink">{{ mp.opponentName() }}</strong> · <span class="amber">Series {{ mp.myWins() }}-{{ mp.opponentWins() }}</span></span>
          }
          <button type="button" class="btn btn-ghost btn-sm" (click)="leaveOnlineRoom($event)">Leave Online</button>
        }
      </div>

      <div class="scoreboard card">
        <div class="score-side">
          <span class="mono label desktop-label">
            @if (mp.role()) {
              {{ mp.role() === 'host' ? (mp.hostName() || 'HOST') + ' · CYAN' : (mp.guestName() || 'YOU') + (viewMode() === 'vr' ? ' · CYAN' : ' (P1 ' + mp.hostName() + ')') }}
            } @else {
              {{ viewMode() === 'vr' ? 'YOU · CYAN PADDLE (MOUSE / WASD)' : 'PLAYER 1 · CYAN (MOUSE / W-S)' }}
            }
          </span>
          <span class="mono label mobile-label">P1 (CYAN)</span>
          <strong class="mono score cyan">{{ p1Score() }}</strong>
        </div>
        <div class="rally-box">
          <span class="mono label">RALLY · FIRST TO {{ winScore }}</span>
          <strong class="mono rally">{{ rally() }} (Best: {{ bestRally() }})</strong>
          <span class="status-pill mono" [class.incoming]="approaching() && viewMode() === 'vr' && !winner() && !paused()">
            @if (winner()) {
              MATCH COMPLETE
            } @else if (paused()) {
              PAUSED
            } @else if (serving()) {
              GET READY...
            } @else if (shotTag() === 'curve') {
              CURVE SHOT ⚡
            } @else if (shotTag() === 'smash') {
              POWER SMASH 🔥
            } @else if (viewMode() === 'vr') {
              @if (approaching()) {
                INCOMING BALL ↓
              } @else {
                {{ mode() === 'ai' ? 'BALL GOING TO AI ↑' : 'BALL GOING TO P2 ↑' }}
              }
            } @else {
              2D ARCADE ACTIVE
            }
          </span>
        </div>
        <div class="score-side right">
          <span class="mono label desktop-label">
            @if (mp.role()) {
              {{ mp.role() === 'host' ? (mp.guestName() || 'GUEST') + ' · PINK' : (mp.hostName() || 'HOST') + ' · PINK' }}
            } @else {
              {{ mode() === 'ai' ? 'OPPONENT · CYBER AI (PINK)' : 'PLAYER 2 · PINK (ARROWS)' }}
            }
          </span>
          <span class="mono label mobile-label">{{ mode() === 'ai' ? 'CYBER AI' : 'P2 (PINK)' }}</span>
          <strong class="mono score pink">{{ p2Score() }}</strong>
        </div>
      </div>

      <vrmg-gameboy-shell
        accent="pink"
        gameTitle="CYBER VOLLEY"
        [modeTag]="viewMode() === 'vr' ? 'VR 3D' : '2D'"
        [subTag]="mode() === 'ai' ? '1P AI' : '2P'"
        [horizontalEnabled]="viewMode() === 'vr'"
        bLabel="RESET"
        aLabel="1P / 2P"
        selectLabel="MUSIC"
        [startLabel]="paused() ? 'RESUME' : 'PAUSE'"
        [paused]="paused()"
        [viewMode]="viewMode()"
        (viewChange)="setViewMode($event)"
        (dpadChange)="onGameboyDpad($event)"
        (pressB)="restart()"
        (pressA)="togglePlayerMode()"
        (pressSelect)="toggleMusic()"
        (pressStart)="togglePause()"
      >
        <div gbScreen class="court-card card">
        @if (viewMode() === 'vr') {
          <div
            #vrStage
            class="vr-stage"
            (pointermove)="onStagePointerMove($event)"
            (pointerleave)="onStagePointerLeave()"
          >
            <a-scene
              #vrScene
              embedded
              renderer="antialias: true; colorManagement: true; powerPreference: high-performance"
              vr-mode-ui="enabled: true"
              background="color: #050816"
              (enter-vr)="onEnterVr()"
              (exit-vr)="onExitVr()"
            >
              <a-sky color="#04030c" radius="200"></a-sky>

              <!-- 3D rooftop arena: stands with an animated crowd, city skyline and stars -->
              <a-entity
                #vrArena
                [attr.vrmg-volley-arena]="'centerX: 0; centerZ: ' + tableCenterZ + '; reducedMotion: ' + reducedMotion()"
              ></a-entity>

              <!-- Giant blocky scoreboard over the far stands -->
              <a-entity position="0 6 -8.6">
                <a-entity [attr.vrmg-volley-scoreboard]="'left: ' + p1Score() + '; right: ' + p2Score()"></a-entity>
                <a-text
                  [attr.value]="mp.role() ? mp.localName() : 'YOU'"
                  font="exo2bold"
                  align="center"
                  color="#00f5d4"
                  width="9"
                  position="-1.55 1.55 0.2"
                ></a-text>
                <a-text
                  [attr.value]="mp.role() ? mp.opponentName() : mode() === 'ai' ? 'CYBER AI' : 'P2'"
                  font="exo2bold"
                  align="center"
                  color="#ff2e97"
                  width="9"
                  position="1.55 1.55 0.2"
                ></a-text>
                <a-text
                  [attr.value]="mp.role() ? ('RALLY ' + rally() + '   SERIES ' + mp.myWins() + ' - ' + mp.opponentWins()) : ('RALLY ' + rally() + '   BEST ' + bestRally())"
                  font="exo2bold"
                  align="center"
                  color="#ffb703"
                  width="6"
                  position="0 -1.5 0.2"
                ></a-text>
              </a-entity>
              <a-light type="ambient" color="#d0dcff" intensity="0.78"></a-light>
              <a-light type="directional" color="#8fa8ff" intensity="0.55" position="0 5 3"></a-light>

              <!-- Arcade arena: glossy floor, light beams over the table, neon pillars and the CYBER VOLLEY sign -->
              <a-circle
                radius="5.5"
                rotation="-90 0 0"
                position="0 0.001 -1.5"
                material="color: #05060d; metalness: 0.7; roughness: 0.22"
              ></a-circle>
              <a-plane
                position="0 0.004 -1.5"
                rotation="-90 0 0"
                width="14"
                height="14"
                segments-width="14"
                segments-height="14"
                material="color: #00f5d4; wireframe: true; opacity: 0.07; transparent: true; depthWrite: false"
              ></a-plane>
              <a-ring
                radius-inner="1.55"
                radius-outer="1.6"
                rotation="-90 0 0"
                [attr.position]="'0 0.006 ' + tableCenterZ"
                material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1; shader: flat; opacity: 0.55; transparent: true"
              ></a-ring>

              <!-- Spotlight over the table, with a soft visible beam -->
              <a-light type="spot" color="#e6f7ff" intensity="0.6" angle="38" penumbra="0.6" distance="7" [attr.position]="'0 3.6 ' + tableCenterZ" rotation="-90 0 0"></a-light>

              <!-- Neon pillars around the arena -->
              @for (pillar of arenaPillars; track $index) {
                <a-entity [attr.position]="pillar.x + ' 0 ' + pillar.z">
                  <a-box width="0.22" height="3.2" depth="0.22" position="0 1.6 0" material="color: #0b0f22; metalness: 0.5; roughness: 0.4"></a-box>
                  <a-box width="0.04" height="3.0" depth="0.235" position="0 1.6 0" [attr.material]="'color: ' + pillar.color + '; emissive: ' + pillar.color + '; emissiveIntensity: 1.2; shader: flat'"></a-box>
                  <a-box width="0.235" height="3.0" depth="0.04" position="0 1.6 0" [attr.material]="'color: ' + pillar.color + '; emissive: ' + pillar.color + '; emissiveIntensity: 1.2; shader: flat'"></a-box>
                </a-entity>
              }

              <!-- Background light beams sweeping the arena -->
              @for (beam of arenaBeams; track $index) {
                <a-entity [attr.position]="beam.x + ' 0 ' + beam.z" [attr.rotation]="'0 0 ' + beam.tilt">
                  <a-cone
                    radius-bottom="0.5"
                    radius-top="0.03"
                    height="6"
                    open-ended="true"
                    position="0 3 0"
                    [attr.material]="'color: ' + beam.color + '; shader: flat; opacity: 0.07; transparent: true; side: double; depthWrite: false'"
                    [attr.animation]="reducedMotion() ? null : 'property: rotation; from: 0 0 -' + beam.swing + '; to: 0 0 ' + beam.swing + '; dir: alternate; loop: true; dur: ' + beam.dur + '; easing: easeInOutSine'"
                  ></a-cone>
                </a-entity>
              }

              <!-- CYBER VOLLEY neon sign over the far end; the model origin is its bottom center. Placed so the flat-screen camera sees all of it -->
              <a-entity position="0 1.44 -6" scale="0.73 0.73 0.73">
                <a-entity gltf-model="url(/models/volley/volley-sign.glb)"></a-entity>
                <a-light type="point" color="#ff2e97" intensity="0.8" distance="3.5" position="0.8 0.45 0.7"></a-light>
                <a-light type="point" color="#16dcea" intensity="0.8" distance="3.5" position="-0.8 1.3 0.7"></a-light>
              </a-entity>

              <!-- The table: everything inside is in table space (y = 0 is the table top) -->
              <a-entity #vrTable [attr.position]="'0 ' + tableTopY() + ' ' + tableCenterZ">
                <!-- Arcade table model: playing surface at y = 0, legs 0.8 m long, stretched to the set height -->
                <a-entity
                  gltf-model="url(/models/volley/volley-table.glb)"
                  [attr.scale]="'1 ' + (tableTopY() / 0.8) + ' 1'"
                ></a-entity>

                @if (mp.myReaction(); as myRx) {
                  <a-entity [attr.position]="'0 0.7 ' + (-tableHalfL - 0.05)">
                    <a-plane width="1.2" height="0.16" material="color: #081826; opacity: 0.92; transparent: true"></a-plane>
                    <a-text [attr.value]="mp.localName() + ': ' + myRx.text" align="center" color="#ffffff" width="1.4" position="0 0 0.01"></a-text>
                  </a-entity>
                }

                <!-- Opponent avatar behind the far end -->
                <a-light type="point" color="#ffd6ec" intensity="0.7" distance="1.6" [attr.position]="'0 0.6 ' + (opponentZ + 0.7)"></a-light>
                <a-entity #vrOpponentAvatar [attr.position]="'0 ' + opponentBaseY + ' ' + opponentZ">
                  <a-entity
                    gltf-model="url(/models/volley/volley-opponent-rigged.glb)"
                    (model-loaded)="onOpponentModelLoaded($event)"
                  ></a-entity>
                  <a-text
                    [attr.value]="mp.role() ? mp.opponentName() : mode() === 'ai' ? ('CYBER AI · ' + aiDifficulty().toUpperCase()) : 'PLAYER 2'"
                    align="center"
                    color="#ff85c0"
                    width="1.6"
                    position="0 0.72 0"
                  ></a-text>
                  @if (mp.opponentReaction()?.text || aiQuip(); as bubbleText) {
                    <a-entity position="0 0.9 0">
                      <a-plane width="1.2" height="0.2" material="color: #190721; opacity: 0.94; transparent: true"></a-plane>
                      <a-box width="1.22" height="0.014" depth="0.01" position="0 0.1 0.005" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 1.2"></a-box>
                      <a-text [attr.value]="bubbleText" align="center" color="#ffffff" width="1.5" position="0 0 0.01"></a-text>
                    </a-entity>
                  }
                </a-entity>

                <!-- Shot / point callout floating over the center line -->
                @if (calloutBanner(); as cb) {
                  <a-entity position="0 0.3 -0.2">
                    <a-plane width="0.9" height="0.14" material="color: #070b1a; opacity: 0.88; transparent: true; depthWrite: false"></a-plane>
                    <a-box width="0.92" height="0.01" depth="0.01" position="0 0.07 0.005" [attr.material]="'color: ' + cb.color + '; emissive: ' + cb.color + '; emissiveIntensity: 1.2'"></a-box>
                    <a-text [attr.value]="cb.text" align="center" [attr.color]="cb.color" width="1.5" position="0 0 0.01"></a-text>
                  </a-entity>
                }

                <!-- Where the incoming ball will cross your paddle line -->
                <a-entity #vrReticle visible="false">
                  <a-box width="0.07" height="0.003" depth="0.008" material="color: #ffb703; emissive: #ffb703; emissiveIntensity: 1; shader: flat"></a-box>
                </a-entity>

                <!-- Rival paddle -->
                <a-entity #vrP2>
                  <a-entity gltf-model="url(/models/volley/volley-paddle-pink.glb)"></a-entity>
                  <a-box
                    [attr.visible]="p2Flash()"
                    [attr.width]="paddleLen + 0.01"
                    height="0.04"
                    [attr.depth]="paddleDepth + 0.01"
                    position="0 0.02 0"
                    material="color: #ffffff; emissive: #ff2e97; emissiveIntensity: 1.4; opacity: 0.5; transparent: true; depthWrite: false"
                  ></a-box>
                </a-entity>

                <!-- Your paddle -->
                <a-entity #vrP1>
                  <a-entity gltf-model="url(/models/volley/volley-paddle-cyan.glb)"></a-entity>
                  <a-box
                    [attr.visible]="p1Flash()"
                    [attr.width]="paddleLen + 0.01"
                    height="0.04"
                    [attr.depth]="paddleDepth + 0.01"
                    position="0 0.02 0"
                    material="color: #ffffff; emissive: #00f5d4; emissiveIntensity: 1.4; opacity: 0.5; transparent: true; depthWrite: false"
                  ></a-box>
                </a-entity>

                <!-- Light tether from your paddle up to your hand (headset only) -->
                <a-box
                  #vrTether
                  width="0.006"
                  height="1"
                  depth="0.006"
                  visible="false"
                  material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1; opacity: 0.45; transparent: true; depthWrite: false"
                ></a-box>

                <!-- Square ball trail -->
                @for (item of trailSpecs; track item.idx) {
                  <a-box
                    #vrTrail
                    [attr.width]="item.size"
                    [attr.height]="item.size"
                    [attr.depth]="item.size"
                    [attr.material]="'color: ' + ballPalette().trailColor + '; emissive: ' + ballPalette().trailEmissive + '; emissiveIntensity: 0.9; opacity: ' + item.opacity + '; transparent: true; depthWrite: false'"
                  ></a-box>
                }

                <!-- The square ball -->
                <a-entity #vrBall>
                  <a-entity gltf-model="url(/models/volley/volley-ball.glb)"></a-entity>
                  <!-- Shot-colored halo: curve and smash tint the glow around the white cube -->
                  <a-box
                    [attr.width]="ballSize * 1.35"
                    [attr.height]="ballSize * 1.35"
                    [attr.depth]="ballSize * 1.35"
                    [attr.material]="'color: ' + ballPalette().haloColor + '; emissive: ' + ballPalette().haloEmissive + '; emissiveIntensity: 0.8; opacity: ' + (shotTag() ? 0.4 : 0.12) + '; transparent: true; depthWrite: false'"
                  ></a-box>
                  <a-light type="point" [attr.color]="ballPalette().lightColor" intensity="0.9" distance="0.9"></a-light>
                </a-entity>

                <!-- Hit shockwave, flat on the table -->
                <a-entity #vrShockwave visible="false">
                  <a-ring
                    rotation="-90 0 0"
                    radius-inner="0.04"
                    radius-outer="0.06"
                    [attr.material]="'color: ' + shockwaveColor() + '; emissive: ' + shockwaveColor() + '; emissiveIntensity: 1.0; opacity: 0.88; transparent: true; side: double; depthWrite: false'"
                  ></a-ring>
                </a-entity>

                <!-- In-scene status panel: HTML overlays are not visible in a headset or a fullscreen canvas -->
                @if (immersive() && (paused() || winner() || mp.status() === 'waiting' || mp.roomExpired())) {
                  <a-entity position="0 0.38 -0.1" rotation="-20 0 0">
                    <a-plane width="1.1" height="0.36" material="color: #070b1a; opacity: 0.92; transparent: true; depthWrite: false"></a-plane>
                    <a-box width="1.12" height="0.012" depth="0.01" position="0 0.18 0.005" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1"></a-box>
                    <a-text [attr.value]="immersiveHeading()" align="center" color="#ffffff" width="1.9" position="0 0.06 0.01"></a-text>
                    <a-text [attr.value]="immersiveHint()" align="center" color="#ffb703" width="1.05" position="0 -0.08 0.01"></a-text>
                  </a-entity>
                }
              </a-entity>

              <!-- Camera: a fixed seat behind the table on desktop; the headset drives it in VR -->
              <a-entity>
                <a-camera
                  [attr.fov]="cameraPose().fovDeg"
                  [attr.position]="immersive() ? '0 1.6 0' : '0 ' + cameraPose().y + ' ' + cameraPose().z"
                  [attr.rotation]="immersive() ? '0 0 0' : cameraPose().pitchDeg + ' 0 0'"
                  look-controls="enabled: false"
                  wasd-controls="enabled: false"
                ></a-camera>
              </a-entity>
            </a-scene>
            <p class="vr-tip mono">
              @if (mode() === 'ai') {
                Mouse or WASD/Arrows move your paddle · push forward on contact = SMASH, sweep sideways = CURVE · VR: your hand is the paddle · Grip: set table height · A/X Pause · B/Y Reset
              } @else {
                2P Local: Player 1 moves the near cyan paddle with Mouse or W/A/S/D · Player 2 moves the far pink paddle with the Arrow Keys
              }
            </p>
          </div>
        } @else {
          <div class="classic-stage">
            @if (mp.status() !== 'idle') {
              <div class="pong-presence-strip mono">
                <div class="presence-side left">
                  <span class="p-dot cyan-bg">H</span>
                  <span>{{ mp.hostName() || 'Host' }}</span>
                  @if ((mp.role() === 'host' ? mp.myReaction() : mp.opponentReaction()); as leftRx) {
                    <span class="pong-bubble cyan-b">{{ leftRx.text }}</span>
                  }
                </div>
                <span class="amber">{{ mp.hostWins() }} - {{ mp.guestWins() }}</span>
                <div class="presence-side right">
                  @if ((mp.role() === 'guest' ? mp.myReaction() : mp.opponentReaction()); as rightRx) {
                    <span class="pong-bubble pink-b">{{ rightRx.text }}</span>
                  }
                  <span>{{ mp.guestName() || 'Waiting...' }}</span>
                  <span class="p-dot pink-bg">G</span>
                </div>
              </div>
            }
            <canvas
              #courtCanvas
              [width]="width"
              [height]="height"
              class="court-canvas"
              (pointermove)="on2dPointerMove($event)"
            ></canvas>
            <p class="vr-tip mono">
              @if (mode() === 'ai') {
                2D Classic: Move mouse/finger over court or press W / S / Up / Down Arrows · Space to Pause
              } @else {
                2D Classic 2P Local: Player 1 (W / S or Mouse) · Player 2 (Up / Down Arrows) · Space to Pause
              }
            </p>
          </div>
        }

        @if (mp.roomExpired()) {
          <div class="overlay">
            <div class="overlay-box card" role="alert">
              <p class="eyebrow mono">ONLINE 2P ARENA</p>
              <h2>This room has expired</h2>
              <p class="pause-sub mono">Your friend can't join {{ mp.roomId() }} anymore. Create a new room and send them the new code.</p>
              <div class="overlay-actions">
                <button type="button" class="btn btn-primary" (click)="hostOnlineRoom($event)">Create a new room</button>
                <button type="button" class="btn btn-ghost" (click)="leaveOnlineRoom($event)">Play without a room</button>
              </div>
            </div>
          </div>
        } @else if (mp.status() === 'waiting') {
          <div class="overlay">
            <div class="overlay-box card">
              <p class="eyebrow mono">ONLINE 2P ARENA</p>
              <h2>Waiting for Opponent</h2>
              <p class="final-score mono">{{ mp.roomId() }}</p>
              <p class="pause-sub mono">Share this room code or open another tab to join</p>
              <div class="overlay-actions">
                <button type="button" class="btn btn-primary" (click)="copyInviteLink($event)">
                  {{ copiedInvite() ? 'Invite Link Copied!' : 'Copy Invite Link' }}
                </button>
                <button type="button" class="btn btn-ghost" (click)="leaveOnlineRoom($event)">Cancel Room</button>
              </div>
            </div>
          </div>
        }

        @if (paused() && !winner() && mp.status() !== 'waiting') {
          <div class="overlay">
            <div class="overlay-box card">
              <p class="eyebrow mono">GAME PAUSED</p>
              <h2>Paused</h2>
              <p class="pause-sub mono">Press Space or click below to continue the rally</p>
              <div class="overlay-actions">
                <button type="button" class="btn btn-primary" (click)="togglePause($event)">
                  Resume Match
                </button>
                <button type="button" class="btn btn-ghost" (click)="restart($event)">Reset Match</button>
              </div>
            </div>
          </div>
        }

        @if (winner()) {
          <div class="overlay">
            <div class="overlay-box card">
              <p class="eyebrow mono">{{ mp.role() ? 'ONLINE SERIES MATCH' : 'MATCH COMPLETE' }}</p>
              <h2>{{ winnerHeading() }}</h2>
              <p class="final-score mono">
                {{ p1Score() }} — {{ p2Score() }} · Best Rally {{ bestRally() }}
                @if (mp.role()) {
                  · Series {{ mp.myWins() }} - {{ mp.opponentWins() }}
                }
              </p>
              <div class="overlay-actions">
                <button
                  type="button"
                  class="btn btn-pink"
                  [disabled]="submitting() || submitted() || p1Score() <= 0"
                  (click)="submitScore()"
                >
                  @if (submitted()) {
                    Score Saved ✓
                  } @else if (submitting()) {
                    Saving...
                  } @else if (p1Score() <= 0) {
                    Score ≥ 1 pt to Submit
                  } @else {
                    Submit P1 Score
                  }
                </button>
                @if (mp.role()) {
                  <button
                    type="button"
                    class="btn btn-primary"
                    [disabled]="mp.rematchRequestedBy() === mp.role()"
                    (click)="requestOnlineRematch($event)"
                  >
                    @if (mp.rematchRequestedBy() === mp.role()) {
                      Waiting for Opponent...
                    } @else if (mp.rematchRequestedBy()) {
                      Accept Rematch!
                    } @else {
                      Request Rematch
                    }
                  </button>
                } @else {
                  <button type="button" class="btn btn-ghost" (click)="restart($event)">Rematch</button>
                }
              </div>
            </div>
          </div>
        }
        </div>

        <div gbHud class="gb-lcd mono">
          <span>P1 <strong class="cyan">{{ p1Score() }}</strong></span>
          <span>RALLY <strong class="amber">{{ rally() }}</strong></span>
          <span>{{ mode() === 'ai' ? 'AI' : 'P2' }} <strong class="pink">{{ p2Score() }}</strong></span>
        </div>
      </vrmg-gameboy-shell>

      <div class="bottom-grid">
        @if (mp.status() !== 'idle') {
          <vrmg-room-social-panel class="social-span" />
        }
        <div class="card panel touch-panel">
          <span class="mono label">
            {{ viewMode() === 'vr' ? 'TOUCH / RACKET D-PAD (P1 X & Y)' : 'TOUCH CONTROLS (P1 UP / DOWN)' }}
          </span>
          <div class="touch-dpad" [class.two-col]="viewMode() === '2d'">
            @if (viewMode() === 'vr') {
              <button
                type="button"
                class="btn btn-ghost"
                (pointerdown)="setTouchKey('p1Left', true)"
                (pointerup)="setTouchKey('p1Left', false)"
                (pointerleave)="setTouchKey('p1Left', false)"
              >
                ◀ Left
              </button>
            }
            <button
              type="button"
              class="btn btn-ghost"
              (pointerdown)="setTouchKey('p1Up', true)"
              (pointerup)="setTouchKey('p1Up', false)"
              (pointerleave)="setTouchKey('p1Up', false)"
            >
              ▲ Move Up
            </button>
            <button
              type="button"
              class="btn btn-ghost"
              (pointerdown)="setTouchKey('p1Down', true)"
              (pointerup)="setTouchKey('p1Down', false)"
              (pointerleave)="setTouchKey('p1Down', false)"
            >
              ▼ Move Down
            </button>
            @if (viewMode() === 'vr') {
              <button
                type="button"
                class="btn btn-ghost"
                (pointerdown)="setTouchKey('p1Right', true)"
                (pointerup)="setTouchKey('p1Right', false)"
                (pointerleave)="setTouchKey('p1Right', false)"
              >
                Right ▶
              </button>
            }
          </div>
        </div>

        <div class="card panel">
          <span class="mono label">CYBER VOLLEY LEADERBOARD</span>
          <ol class="mini-board">
            @for (entry of leaderboard(); track entry.id) {
              <li>
                <span>{{ entry.playerName }}</span>
                <strong class="mono pink">{{ entry.score }} pts (Rally {{ entry.level }})</strong>
              </li>
            }
          </ol>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .game-shell { max-width: 1040px; margin: 0 auto; padding: 1.15rem 1.25rem 3rem; scroll-margin-top: 4.5rem; }
    .game-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 0.85rem; margin-bottom: 0.75rem; flex-wrap: wrap; }
    .back-link { font-size: 0.8rem; color: var(--neon-pink); display: inline-block; margin-bottom: 0.25rem; }
    h1 { margin: 0; font-size: 1.65rem; display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .vr-tag { font-size: 0.7rem; padding: 0.22rem 0.5rem; border-radius: 6px; background: rgba(255, 46, 151, 0.14); color: var(--neon-pink); border: 1px solid rgba(255, 46, 151, 0.35); }
    .header-actions { display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: center; }
    .diff-group { display: inline-flex; gap: 0.2rem; padding: 0.14rem; border-radius: 8px; background: rgba(255, 255, 255, 0.04); border: 1px solid var(--border-subtle); }
    .online-bar { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; padding: 0.55rem 0.85rem; margin-bottom: 0.65rem; font-size: 0.78rem; }
    .online-title { color: var(--neon-pink); font-weight: 700; letter-spacing: 0.06em; }
    .online-pill { padding: 0.16rem 0.5rem; border-radius: 999px; background: rgba(0, 245, 212, 0.12); border: 1px solid rgba(0, 245, 212, 0.35); }
    .online-input { background: #0a0c14; border: 1px solid var(--border-subtle); border-radius: 6px; padding: 0.32rem 0.55rem; color: var(--text-primary); font-size: 0.78rem; width: 178px; }
    .online-err { color: var(--neon-pink); }
    .btn-sm { padding: 0.32rem 0.65rem; font-size: 0.76rem; }
    .scoreboard { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0.7rem 1.15rem; margin-bottom: 0.75rem; gap: 0.75rem; }
    .score-side.right { text-align: right; }
    .rally-box { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 0.16rem; }
    .label { font-size: 0.7rem; color: var(--text-muted); letter-spacing: 0.06em; display: block; }
    .label.mobile-label { display: none; }
    .score { font-size: 1.9rem; line-height: 1.1; }
    .rally { font-size: 0.9rem; color: var(--neon-amber); }
    .status-pill { font-size: 0.68rem; padding: 0.14rem 0.52rem; border-radius: 999px; background: rgba(255, 255, 255, 0.06); color: var(--text-muted); border: 1px solid var(--border-subtle); }
    .status-pill.incoming { color: var(--neon-cyan); border-color: rgba(0, 245, 212, 0.45); background: rgba(0, 245, 212, 0.12); }
    .cyan { color: var(--neon-cyan); }
    .pink { color: var(--neon-pink); }
    .amber { color: var(--neon-amber); }
    .gb-lcd { display: none; }
    .court-card { position: relative; padding: 0.8rem; display: flex; justify-content: center; margin-bottom: 0.8rem; }
    .vr-stage, .classic-stage { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 0.45rem; }
    .vr-stage { cursor: crosshair; touch-action: none; user-select: none; }
    .pong-presence-strip { width: 100%; max-width: 720px; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; font-size: 0.74rem; padding: 0.25rem 0.45rem; background: rgba(9, 13, 28, 0.86); border: 1px solid var(--border-subtle); border-radius: 10px; flex-wrap: wrap; }
    .presence-side { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
    .p-dot { width: 18px; height: 18px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.66rem; font-weight: 700; color: #050811; }
    .cyan-bg { background: var(--neon-cyan); }
    .pink-bg { background: var(--neon-pink); }
    .pong-bubble { padding: 0.14rem 0.48rem; border-radius: 999px; font-size: 0.7rem; color: #fff; background: rgba(7, 18, 32, 0.95); border: 1px solid var(--neon-cyan); }
    .pink-b { background: rgba(26, 7, 29, 0.95); border-color: var(--neon-pink); }
    .social-span { grid-column: 1 / -1; }
    a-scene { width: 100%; height: 470px; display: block; border-radius: 12px; overflow: hidden; border: 1px solid rgba(0, 245, 212, 0.32); box-shadow: 0 0 36px rgba(0, 245, 212, 0.1); }
    .vr-tip { margin: 0; font-size: 0.74rem; color: var(--text-muted); text-align: center; }
    .court-canvas { width: 100%; max-width: 720px; height: auto; display: block; background: #060811; border-radius: 10px; border: 1px solid rgba(255, 46, 151, 0.35); box-shadow: 0 0 32px rgba(255, 46, 151, 0.12); cursor: ns-resize; touch-action: none; }
    .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 17, 0.84); border-radius: var(--radius-lg); padding: 1rem; z-index: 10; }
    .overlay-box { text-align: center; padding: 1.4rem; max-width: 320px; width: 100%; }
    .eyebrow { font-size: 0.72rem; color: var(--neon-cyan); letter-spacing: 0.12em; margin: 0 0 0.35rem; }
    .pause-sub { font-size: 0.8rem; color: var(--text-muted); margin: 0.4rem 0 1.1rem; }
    .final-score { font-size: 1.1rem; color: var(--neon-pink); margin: 0.5rem 0 1.2rem; }
    .overlay-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .bottom-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
    .panel { padding: 0.85rem 1.1rem; }
    .touch-dpad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.45rem; margin-top: 0.55rem; }
    .touch-dpad.two-col { grid-template-columns: repeat(2, 1fr); }
    .touch-dpad button { touch-action: none; user-select: none; }
    .mini-board { margin: 0.55rem 0 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.32rem; font-size: 0.86rem; }
    .mini-board li { display: flex; justify-content: space-between; gap: 0.5rem; }
    @media (max-width: 680px) {
      .game-shell { padding: 0.4rem 0.45rem 1.75rem; }
      .game-header, .scoreboard, .vr-tip { display: none; }
      .court-card { padding: 0; margin-bottom: 0; border: none; border-radius: 0; background: transparent; backdrop-filter: none; }
      a-scene { height: 230px; border: none; border-radius: 0; box-shadow: none; }
      .court-canvas { max-height: 230px; width: 100%; border: none; border-radius: 0; box-shadow: none; }
      .gb-lcd {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.35rem;
        padding: 0.28rem 0.55rem;
        background: rgba(10, 15, 28, 0.92);
        border: 1px solid rgba(255, 46, 151, 0.24);
        border-radius: 6px;
        font-size: 0.7rem;
        color: var(--text-muted);
      }
      .gb-lcd strong { color: var(--text-primary); }
      .bottom-grid { grid-template-columns: 1fr; gap: 0.65rem; }
      .overlay-box { padding: 0.65rem; }
      .overlay-box h2 { margin: 0.15rem 0; font-size: 1.05rem; }
      .final-score { margin: 0.25rem 0 0.45rem; font-size: 0.85rem; }
      .overlay-actions { gap: 0.35rem; }
      .touch-panel { display: none; }
      .panel { padding: 0.65rem 0.8rem; }
    }
  `],
})
export class PongPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('courtCanvas') courtCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('vrStage') vrStage?: ElementRef<HTMLDivElement>;
  @ViewChild('vrScene') vrScene?: ElementRef<AFrameEntity>;
  @ViewChild('vrP1') vrP1?: ElementRef<AFrameEntity>;
  @ViewChild('vrP2') vrP2?: ElementRef<AFrameEntity>;
  @ViewChild('vrOpponentAvatar') vrOpponentAvatar?: ElementRef<AFrameEntity>;
  @ViewChild('vrBall') vrBall?: ElementRef<AFrameEntity>;
  @ViewChild('vrReticle') vrReticle?: ElementRef<AFrameEntity>;
  @ViewChild('vrShockwave') vrShockwave?: ElementRef<AFrameEntity>;
  @ViewChild('vrTether') vrTether?: ElementRef<AFrameEntity>;
  @ViewChild('vrArena') vrArena?: ElementRef<AFrameEntity>;
  @ViewChildren('vrTrail') vrTrails?: QueryList<ElementRef<AFrameEntity>>;

  private readonly leaderboardFinder = inject(LeaderboardFinder);
  private readonly scoreSubmitter = inject(ScoreSubmitter);
  readonly mp = inject(MatchSession);
  private readonly sound = inject(SOUND_PLAYER);
  private readonly route = inject(ActivatedRoute);
  private readonly engine2d = new PongEngine('ai');
  private readonly engine3d = new TablePongEngine('ai');
  private prevMpStatus = 'idle';
  private prevGuestRally = 0;
  private prevGuestP1 = 0;
  private prevGuestP2 = 0;
  private roundWinRecorded = false;
  private lastRematchRound = 0;
  private calloutTimer: ReturnType<typeof setTimeout> | null = null;
  private aiQuipTimer: ReturnType<typeof setTimeout> | null = null;
  private p1FlashTimer: ReturnType<typeof setTimeout> | null = null;
  private p2FlashTimer: ReturnType<typeof setTimeout> | null = null;
  private rafId: number | null = null;
  private xrRafId: number | null = null;
  private xrRafSession: XrSessionLike | null = null;
  private lastFrame = 0;
  private shockwaveUntil = 0;
  private shockwaveStart = 0;
  private trail2d: { x: number; y: number }[] = [];

  private prev2dRally = 0;
  private prev2dP1 = 0;
  private prev2dP2 = 0;
  private readonly vrPrevButtons = new Map<string, boolean[]>();
  /** The hand that moves the paddle: the last one to pull its trigger. */
  private activeHand: 'left' | 'right' = 'right';
  private activeSource: XrInputSourceLike | null = null;
  private lastHandY: number | null = null;
  /** Shift between the real hand z and the paddle z, see slideHandIntoZone. Restarts when the hand changes. */
  private handZOffset = 0;
  private handZOffsetOwner: string | null = null;

  readonly width = PONG_WIDTH;
  readonly height = PONG_HEIGHT;
  readonly winScore = WIN_SCORE;
  readonly tableHalfW = TABLE_HALF_W;
  readonly tableHalfL = TABLE_HALF_L;
  readonly tableCenterZ = TABLE_CENTER_Z;
  readonly paddleLen = PADDLE_LEN;
  readonly paddleDepth = PADDLE_DEPTH;
  readonly ballSize = BALL_R * 2;
  readonly arenaPillars = [
    { x: -2.6, z: 0.6, color: '#00f5d4' },
    { x: 2.6, z: 0.6, color: '#00f5d4' },
    { x: -2.6, z: -3.2, color: '#ff2e97' },
    { x: 2.6, z: -3.2, color: '#ff2e97' },
  ];
  readonly arenaBeams = [
    { x: -4.2, z: -5.5, tilt: 12, swing: 14, dur: 5200, color: '#00f5d4' },
    { x: -1.6, z: -6.5, tilt: 4, swing: 10, dur: 6100, color: '#ff2e97' },
    { x: 1.6, z: -6.5, tilt: -4, swing: 10, dur: 5700, color: '#00f5d4' },
    { x: 4.2, z: -5.5, tilt: -12, swing: 14, dur: 6600, color: '#ff2e97' },
  ];

  /** The opponent bust stands behind the far end, its base level with the table top. */
  readonly opponentBaseY = 0;
  /** Home z of the robot: its shoulder ~0.3 m behind the paddle's home line, so the hand reaches the grip. */
  readonly opponentZ = -(TABLE_HALF_L - PADDLE_HOME_INSET) - 0.3 + 0.06;
  private robotArm: { shoulder: ThreeObjectLike; forearm: ThreeObjectLike; shoulderRest: number; forearmRest: number } | null = null;

  readonly trailSpecs = [
    { idx: 0, size: 0.036, opacity: 0.5 },
    { idx: 1, size: 0.031, opacity: 0.38 },
    { idx: 2, size: 0.026, opacity: 0.28 },
    { idx: 3, size: 0.021, opacity: 0.2 },
    { idx: 4, size: 0.016, opacity: 0.13 },
    { idx: 5, size: 0.012, opacity: 0.08 },
  ];

  readonly input3d: TablePongInput = {
    p1Left: false,
    p1Right: false,
    p1Up: false,
    p1Down: false,
    p2Left: false,
    p2Right: false,
    p2Up: false,
    p2Down: false,
  };

  readonly viewMode = signal<'vr' | '2d'>(prefersHandheldLayout() ? '2d' : 'vr');
  readonly mode = signal<PongMode>('ai');
  readonly cameraPose = signal<TableCameraPose>({ y: 1.65, z: 0.55, pitchDeg: -21, fovDeg: 62 });
  readonly tableTopY = signal(DEFAULT_TABLE_TOP_Y);
  readonly p1Score = signal(0);
  readonly p2Score = signal(0);
  readonly rally = signal(0);
  readonly bestRally = signal(0);
  readonly paused = signal(false);
  readonly winner = signal<'P1' | 'P2' | null>(null);
  readonly approaching = signal(false);
  readonly shockwaveColor = signal('#00f5d4');
  readonly reducedMotion = signal(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly leaderboard = signal<ScoreEntry[]>([]);
  readonly copiedInvite = signal(false);
  readonly aiDifficulty = signal<PongAiDifficulty>('arcade');
  readonly shotTag = signal<'curve' | 'smash' | null>(null);
  readonly ballPalette = computed(() => resolvePongBallPalette(this.shotTag()));
  readonly serving = signal(false);
  readonly calloutBanner = signal<{ text: string; color: string } | null>(null);
  readonly aiQuip = signal<string | null>(null);
  readonly p1Flash = signal(false);
  readonly p2Flash = signal(false);
  /** True while A-Frame is in vr-mode: a real XR session or the desktop fullscreen fallback. */
  readonly immersive = signal(false);
  /** True only while a real WebXR session is presenting (headset). */
  readonly xrPresenting = signal(false);
  roomCodeInput = '';

  constructor() {
    ensureArcadeModelTintComponent();
    ensureVolleyArenaComponents();

    effect(() => {
      const nextStatus = this.mp.status();
      if (nextStatus === 'connected' && this.prevMpStatus !== 'connected') {
        this.restart();
      }
      this.prevMpStatus = nextStatus;
    });

    effect(() => {
      const round = this.mp.rematchRound();
      if (round > this.lastRematchRound) {
        this.lastRematchRound = round;
        this.restart();
      }
    });

    effect(() => {
      const w = this.winner();
      const myRole = this.mp.role();
      if (!w || !myRole || this.roundWinRecorded) return;
      this.roundWinRecorded = true;
      const winnerRole =
        this.viewMode() === 'vr'
          ? w === 'P1'
            ? myRole
            : myRole === 'host'
              ? 'guest'
              : 'host'
          : w === 'P1'
            ? 'host'
            : 'guest';
      this.mp.recordRoundWin(winnerRole);
    });

    effect(() => {
      const opp = this.mp.opponentState();
      const role = this.mp.role();
      if (!opp || !role) return;

      if (role === 'host') {
        const gx = opp['guestX'];
        const gz = opp['guestZ'];
        const gy2d = opp['guestY2d'];
        if (typeof gx === 'number' && typeof gz === 'number') {
          // The guest plays from the other end: turn its paddle around into host table space.
          this.engine3d.setOpponentPaddle(-gx, -gz);
        }
        if (typeof gy2d === 'number') {
          this.engine2d.setP2Y(gy2d);
        }
        return;
      }

      if (role === 'guest') {
        const snap3d = opp['snap3d'] as TablePongSnapshot | undefined;
        const snap2d = opp['snap2d'] as Record<string, unknown> | undefined;
        if (snap3d) {
          this.engine3d.applyMirroredHostSnapshot(snap3d);
          const st3 = this.engine3d.getState();
          if (st3.rally > this.prevGuestRally) {
            this.sound.playPaddleHit(st3.rally, 0, st3.ballVz < 0);
          }
          if (st3.p1Score > this.prevGuestP1) {
            this.sound.playScore(true);
            this.cheerCrowd(1);
          } else if (st3.p2Score > this.prevGuestP2) {
            this.sound.playScore(false);
            this.cheerCrowd(0.6);
          }
          this.prevGuestRally = st3.rally;
          this.prevGuestP1 = st3.p1Score;
          this.prevGuestP2 = st3.p2Score;
        }
        if (snap2d && typeof snap2d['ballX'] === 'number') {
          this.engine2d.applyRemoteSnapshot(
            snap2d as unknown as Parameters<PongEngine['applyRemoteSnapshot']>[0],
            true
          );
          if (this.viewMode() === '2d') {
            this.handle2dAudio();
          }
        }
        this.syncSignals();
      }
    });
  }

  async ngAfterViewInit(): Promise<void> {
    ensureArcadeModelTintComponent();
    ensureVolleyArenaComponents();
    const qpMode = this.route.snapshot.queryParamMap.get('mode');
    const qpRoom = this.route.snapshot.queryParamMap.get('room');
    const qpRole = this.route.snapshot.queryParamMap.get('role');
    if (qpMode === '2p' || qpRoom) {
      this.setMode('2p');
    }
    if (qpRoom && qpRole === 'guest') {
      await this.mp.joinMatch(qpRoom, 'cyber-pong');
    } else if (qpRoom && qpRole === 'host') {
      await this.mp.attachRoom(qpRoom, 'cyber-pong', 'host');
    }

    this.updateCameraFrustum();
    this.sound.setSceneActive(true);
    this.syncSignals();
    this.lastFrame = performance.now();
    this.scheduleNextFrame();

    setTimeout(() => {
      ensureResponsiveViewportMeta();
      this.updateCameraFrustum();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
    }, 60);

    this.leaderboard.set(await this.leaderboardFinder.run('cyber-pong', 5));
  }

  ngOnDestroy(): void {
    this.sound.setSceneActive(false);
    ensureResponsiveViewportMeta();
    this.cancelScheduledFrames();
    this.clearEffectTimers();
    this.mp.leave();
  }

  onEnterVr(): void {
    this.immersive.set(true);
    this.xrPresenting.set(this.isXrPresenting());
    this.engine3d.clearPaddleTarget();
    this.vrPrevButtons.clear();
    this.activeSource = null;
    this.lastFrame = performance.now();
    this.cancelScheduledFrames();
    this.scheduleNextFrame();
  }

  onExitVr(): void {
    this.immersive.set(false);
    this.xrPresenting.set(false);
    this.engine3d.clearPaddleTarget();
    this.vrPrevButtons.clear();
    this.activeSource = null;
    this.lastFrame = performance.now();
    this.cancelScheduledFrames();
    this.scheduleNextFrame();
  }

  immersiveHeading(): string {
    if (this.mp.roomExpired()) return 'ROOM EXPIRED';
    if (this.mp.status() === 'waiting') return 'WAITING FOR OPPONENT';
    if (this.winner()) return this.winnerHeading().toUpperCase();
    return 'PAUSED';
  }

  immersiveHint(): string {
    const headset = this.xrPresenting();
    if (this.mp.roomExpired()) return headset ? 'Exit VR to create a new room' : 'Press Esc to create a new room';
    if (this.mp.status() === 'waiting') return 'Room ' + (this.mp.roomId() ?? '') + ' · share the code to play';
    if (this.winner()) {
      const score = this.p1Score() + ' - ' + this.p2Score();
      return headset ? score + '  ·  Trigger or A / X: play again' : score + '  ·  R: play again';
    }
    return headset ? 'A / X: resume  ·  B / Y: reset  ·  Grip: table height' : 'Space: resume  ·  R: reset';
  }

  private isXrPresenting(): boolean {
    return Boolean(this.vrScene?.nativeElement?.renderer?.xr?.isPresenting);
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
    const sceneEl = this.vrScene?.nativeElement;
    const inVr =
      this.viewMode() === 'vr' &&
      Boolean(sceneEl?.is?.('vr-mode') || sceneEl?.renderer?.xr?.isPresenting);
    const session = inVr ? sceneEl?.renderer?.xr?.getSession?.() : null;

    if (session && typeof session.requestAnimationFrame === 'function') {
      this.xrRafSession = session;
      this.xrRafId = session.requestAnimationFrame((time: number, frame?: XrFrameLike) => this.loop(time, frame));
    } else {
      this.xrRafSession = null;
      this.xrRafId = null;
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    ensureResponsiveViewportMeta();
    this.updateCameraFrustum();
  }

  setViewMode(nextMode: 'vr' | '2d', event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (this.viewMode() === nextMode) return;

    if (nextMode === '2d') {
      const st = this.engine3d.getState();
      this.engine2d.syncMatchMeta({
        p1Score: st.p1Score,
        p2Score: st.p2Score,
        rally: st.rally,
        bestRally: st.bestRally,
        paused: st.paused,
        winner: st.winner,
      });
      this.prev2dP1 = st.p1Score;
      this.prev2dP2 = st.p2Score;
      this.prev2dRally = st.rally;
    } else {
      const st = this.engine2d.getState();
      this.engine3d.syncMatchMeta({
        p1Score: st.p1Score,
        p2Score: st.p2Score,
        rally: st.rally,
        bestRally: st.bestRally,
        paused: st.paused,
        winner: st.winner,
      });
    }

    this.viewMode.set(nextMode);
    this.syncSignals();
    this.sound.setSceneActive(!this.paused() && !this.winner());

    setTimeout(() => {
      ensureResponsiveViewportMeta();
      this.updateCameraFrustum();
      if (nextMode === '2d') {
        this.draw2d();
      } else if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
    }, 20);
  }

  setTouchKey(key: keyof TablePongInput, active: boolean): void {
    this.input3d[key] = active;
  }

  onGameboyDpad(ev: GameboyDpadEvent): void {
    if (ev.direction === 'up') this.setTouchKey('p1Up', ev.active);
    else if (ev.direction === 'down') this.setTouchKey('p1Down', ev.active);
    else if (ev.direction === 'left') this.setTouchKey('p1Left', ev.active);
    else if (ev.direction === 'right') this.setTouchKey('p1Right', ev.active);
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
  }

  togglePlayerMode(): void {
    this.setMode(this.mode() === 'ai' ? '2p' : 'ai');
  }

  onStagePointerMove(event: PointerEvent): void {
    if (this.viewMode() !== 'vr' || this.paused() || this.winner() || this.isXrPresenting()) return;
    // Measure the canvas, not the stage: in A-Frame's desktop fullscreen the canvas fills the
    // screen while the stage keeps its embedded size.
    const el = this.vrScene?.nativeElement?.canvas ?? this.vrStage?.nativeElement;
    if (!el) return;
    const target = projectPointerToTable(
      event.clientX,
      event.clientY,
      el.getBoundingClientRect(),
      this.cameraPose(),
      this.tableTopY()
    );
    if (target) this.engine3d.setPaddleTarget(target.x, target.z);
  }

  onStagePointerLeave(): void {
    this.engine3d.clearPaddleTarget();
  }

  on2dPointerMove(event: PointerEvent): void {
    const canvas = this.courtCanvas?.nativeElement;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.height <= 0) return;
    const relY = ((event.clientY - rect.top) / rect.height) * PONG_HEIGHT;
    const st = this.engine2d.getState();
    if (!st.paused && !st.winner) {
      const nextY = Math.max(0, Math.min(PONG_HEIGHT - PADDLE_HEIGHT, relY - PADDLE_HEIGHT / 2));
      if (this.mp.role() === 'guest') {
        st.p2Y = nextY;
      } else {
        st.p1Y = nextY;
      }
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(event.key)) {
      if (event.cancelable) {
        event.preventDefault();
      }
    }
    if (event.key === 'w' || event.key === 'W') this.input3d.p1Up = true;
    if (event.key === 's' || event.key === 'S') this.input3d.p1Down = true;
    if (event.key === 'a' || event.key === 'A') this.input3d.p1Left = true;
    if (event.key === 'd' || event.key === 'D') this.input3d.p1Right = true;

    const localArrows = this.mode() === 'ai' || Boolean(this.mp.role());
    if (event.key === 'ArrowUp') {
      if (localArrows) this.input3d.p1Up = true;
      else this.input3d.p2Up = true;
    }
    if (event.key === 'ArrowDown') {
      if (localArrows) this.input3d.p1Down = true;
      else this.input3d.p2Down = true;
    }
    if (event.key === 'ArrowLeft') {
      if (localArrows) this.input3d.p1Left = true;
      else this.input3d.p2Left = true;
    }
    if (event.key === 'ArrowRight') {
      if (localArrows) this.input3d.p1Right = true;
      else this.input3d.p2Right = true;
    }
    if (event.key === ' ' && !event.repeat) {
      this.togglePause();
    }
    if ((event.key === 'r' || event.key === 'R') && !event.repeat) {
      this.restart();
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    if (event.key === 'w' || event.key === 'W') this.input3d.p1Up = false;
    if (event.key === 's' || event.key === 'S') this.input3d.p1Down = false;
    if (event.key === 'a' || event.key === 'A') this.input3d.p1Left = false;
    if (event.key === 'd' || event.key === 'D') this.input3d.p1Right = false;
    if (event.key === 'ArrowUp') {
      this.input3d.p1Up = false;
      this.input3d.p2Up = false;
    }
    if (event.key === 'ArrowDown') {
      this.input3d.p1Down = false;
      this.input3d.p2Down = false;
    }
    if (event.key === 'ArrowLeft') {
      this.input3d.p1Left = false;
      this.input3d.p2Left = false;
    }
    if (event.key === 'ArrowRight') {
      this.input3d.p1Right = false;
      this.input3d.p2Right = false;
    }
  }

  setMode(mode: PongMode, event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.mode.set(mode);
    this.clearAllKeys();
    this.clearEffectTimers();
    this.engine3d.setMode(mode);
    this.engine2d.setMode(mode);
    this.trail2d = [];
    this.reset2dAudioTrackers();
    this.submitted.set(false);
    this.syncSignals();
    this.sound.setSceneActive(true);
  }

  setDifficulty(diff: PongAiDifficulty, event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.aiDifficulty.set(diff);
    this.engine3d.setDifficulty(diff);
    this.engine2d.setDifficulty(diff);
    this.restart();
    this.triggerCallout(`AI: ${diff.toUpperCase()}`, '#00f5d4');
  }

  togglePause(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.engine3d.togglePause();
    this.engine2d.syncMatchMeta({
      p1Score: this.engine2d.getState().p1Score,
      p2Score: this.engine2d.getState().p2Score,
      bestRally: this.engine2d.getState().bestRally,
      paused: this.engine3d.getState().paused,
      winner: this.engine2d.getState().winner,
    });
    this.syncSignals();
    this.sound.setSceneActive(!this.paused() && !this.winner());
  }

  async hostOnlineRoom(event?: Event): Promise<void> {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.setMode('2p');
    await this.mp.hostMatch('cyber-pong');
  }

  async joinOnlineRoom(event?: Event): Promise<void> {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.setMode('2p');
    const joined = await this.mp.joinMatch(this.roomCodeInput, 'cyber-pong');
    if (joined) {
      this.roomCodeInput = '';
    }
  }

  leaveOnlineRoom(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.copiedInvite.set(false);
    this.mp.leave();
  }

  copyInviteLink(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    const id = this.mp.roomId();
    if (!id || typeof window === 'undefined') return;
    const url = `${window.location.origin}/play/volley?room=${encodeURIComponent(id)}&role=guest&mode=2p`;
    void window.navigator?.clipboard?.writeText(url).then(
      () => {
        this.copiedInvite.set(true);
        setTimeout(() => this.copiedInvite.set(false), 2000);
      },
      () => undefined
    );
  }

  restart(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.roundWinRecorded = false;
    this.clearAllKeys();
    this.engine3d.reset();
    this.engine2d.reset();
    this.trail2d = [];
    this.reset2dAudioTrackers();
    this.prevGuestRally = 0;
    this.prevGuestP1 = 0;
    this.prevGuestP2 = 0;
    this.submitted.set(false);
    this.syncSignals();
    this.sound.setSceneActive(true);
  }

  async submitScore(): Promise<void> {
    if (this.p1Score() <= 0) return;
    this.submitting.set(true);
    try {
      const saved = await this.scoreSubmitter.run('cyber-pong', this.p1Score(), Math.max(1, this.bestRally()));
      if (saved) {
        this.submitted.set(true);
        this.leaderboard.set(await this.leaderboardFinder.run('cyber-pong', 5));
      }
    } finally {
      this.submitting.set(false);
    }
  }

  private updateCameraFrustum(): void {
    if (typeof window === 'undefined') return;
    const stageEl = this.vrStage?.nativeElement;
    const canvasEl = this.vrScene?.nativeElement?.canvas;
    const w = canvasEl?.clientWidth || stageEl?.clientWidth || window.innerWidth;
    const h = canvasEl?.clientHeight || stageEl?.clientHeight || (window.innerWidth <= 680 ? 230 : 470);
    const aspect = h > 0 ? w / h : 1.8;

    if (aspect < 1.35) {
      // Narrow / mobile viewport: sit higher and further back so the whole table fits.
      this.cameraPose.set({ y: 1.9, z: 0.6, pitchDeg: -48, fovDeg: 70 });
    } else {
      this.cameraPose.set({ y: 1.65, z: 0.55, pitchDeg: -21, fovDeg: 62 });
    }
  }

  private clearAllKeys(): void {
    this.input3d.p1Left = false;
    this.input3d.p1Right = false;
    this.input3d.p1Up = false;
    this.input3d.p1Down = false;
    this.input3d.p2Left = false;
    this.input3d.p2Right = false;
    this.input3d.p2Up = false;
    this.input3d.p2Down = false;
  }

  private loop = (now: number, frame?: XrFrameLike): void => {
    this.rafId = null;
    this.xrRafId = null;
    this.scheduleNextFrame();

    const clockNow = Number.isFinite(now) ? now : performance.now();
    const dt = Math.min(0.05, Math.max(0, (clockNow - this.lastFrame) / 1000));
    this.lastFrame = clockNow;

    try {
      if (this.mp.status() === 'waiting') {
        if (this.viewMode() === 'vr') this.syncVrEntities(clockNow);
        else this.draw2d();
        return;
      }

      const role = this.mp.role();
      const onlineConnected = this.mp.status() === 'connected';

      if (role === 'guest' && onlineConnected) {
        if (this.viewMode() === 'vr') {
          this.pollXrHands(frame);
          this.engine3d.stepLocalPaddle(dt, this.input3d);
          this.syncSignals();
          this.syncVrEntities(clockNow);
        } else {
          const st2 = this.engine2d.getState();
          const up = Boolean(this.input3d.p1Up || this.input3d.p2Up);
          const down = Boolean(this.input3d.p1Down || this.input3d.p2Down);
          const dy = (down ? 1 : 0) - (up ? 1 : 0);
          if (dy !== 0) {
            this.engine2d.setP2Y(st2.p2Y + dy * 380 * dt);
          }
          this.syncSignals();
          this.draw2d();
        }
        const st3 = this.engine3d.getState();
        const st2 = this.engine2d.getState();
        this.mp.sendState({
          guestX: Number(st3.p1X.toFixed(3)),
          guestZ: Number(st3.p1Z.toFixed(3)),
          guestY2d: Math.round(st2.p2Y),
        });
        return;
      }

      if (this.viewMode() === 'vr') {
        this.pollXrHands(frame);
        const events = this.engine3d.step(dt, this.input3d);
        this.handle3dEvents(events, now);
        this.syncSignals();
        this.syncVrEntities(now);
      } else {
        this.engine2d.step(dt, {
          p1Up: Boolean(this.input3d.p1Up),
          p1Down: Boolean(this.input3d.p1Down),
          p2Up: Boolean(this.input3d.p2Up),
          p2Down: Boolean(this.input3d.p2Down),
        });
        this.handle2dAudio();
        this.syncSignals();
        this.draw2d();
      }

      if (role === 'host' && onlineConnected) {
        const snap3d = this.engine3d.getSnapshot();
        const snap2d = this.engine2d.getState();
        const activeScore = this.viewMode() === 'vr' ? snap3d.p1Score : snap2d.p1Score;
        const finished = Boolean(snap3d.winner || snap2d.winner);
        this.mp.sendState({ snap3d, snap2d }, activeScore, finished);
      }
    } catch {
      // Never allow transient A-Frame WebXR DOM readiness states to abort the game loop
    }
  };

  /**
   * Headset input: the paddle follows the grip of the active hand, projected onto the table.
   * The trigger picks the active hand, grip sets the table height, A/X pauses, B/Y resets.
   */
  private pollXrHands(frame?: XrFrameLike): void {
    const sceneEl = this.vrScene?.nativeElement;
    // Only a real XR session has controllers. A-Frame's desktop fullscreen fallback also sets
    // the vr-mode state, but there the mouse drives the paddle.
    const xr = sceneEl?.renderer?.xr;
    if (!sceneEl || !xr?.isPresenting) {
      this.vrPrevButtons.clear();
      this.activeSource = null;
      this.lastHandY = null;
      this.handZOffsetOwner = null;
      return;
    }

    const session = xr.getSession?.();
    const refSpace = xr.getReferenceSpace?.();
    let activePos: { x: number; y: number; z: number } | null = null;
    let fallbackPos: { x: number; y: number; z: number } | null = null;
    let fallbackSource: XrInputSourceLike | null = null;

    for (const source of session?.inputSources ?? []) {
      const hand = source.handedness === 'left' ? 'left' : source.handedness === 'right' ? 'right' : null;
      const gp = source.gamepad;
      const handKey = source.handedness || 'xr';
      const prev = this.vrPrevButtons.get(handKey) ?? [];
      const btns = gp?.buttons ?? [];
      const justPressed = (idx: number): boolean => Boolean(btns[idx]?.pressed && !prev[idx]);

      if (hand && justPressed(0)) {
        this.activeHand = hand;
        if (this.winner()) this.restart();
      }
      if (justPressed(4)) {
        if (this.winner()) this.restart();
        else this.togglePause();
      } else if (justPressed(5)) {
        this.restart();
      }
      this.vrPrevButtons.set(handKey, btns.map((b) => Boolean(b.pressed)));

      const pose = frame?.getPose && source.gripSpace && refSpace ? frame.getPose(source.gripSpace, refSpace) : null;
      const pos = pose?.transform.position;
      if (!pos) continue;
      if (hand === this.activeHand) {
        activePos = { x: pos.x, y: pos.y, z: pos.z };
        this.activeSource = source;
        if (justPressed(1)) this.tableTopY.set(tableTopFromHand(pos.y));
      } else if (!fallbackPos) {
        fallbackPos = { x: pos.x, y: pos.y, z: pos.z };
        fallbackSource = source;
      }
    }

    const handPos = activePos ?? fallbackPos;
    if (!activePos && fallbackSource) this.activeSource = fallbackSource;
    if (!handPos) {
      this.lastHandY = null;
      return;
    }
    this.lastHandY = handPos.y;
    const onTable = handToTable(handPos);
    const owner = this.activeSource?.handedness ?? null;
    if (owner !== this.handZOffsetOwner) {
      this.handZOffsetOwner = owner;
      this.handZOffset = 0;
    }
    const slid = slideHandIntoZone(onTable.z, this.handZOffset);
    this.handZOffset = slid.offset;
    this.engine3d.setPaddleTarget(onTable.x, slid.z);
  }

  private pulseActiveHand(intensity: number, durationMs: number): void {
    try {
      void this.activeSource?.gamepad?.hapticActuators?.[0]?.pulse?.(intensity, durationMs);
    } catch {
      // Haptics are optional.
    }
  }

  private handle3dEvents(events: TablePongEvent[], now: number): void {
    for (const ev of events) {
      const pan = ev.x / TABLE_HALF_W;
      if (ev.type === 'paddle-p1') {
        this.sound.playPaddleHit(ev.rally, pan, true);
        this.flashPaddle('p1');
        this.pulseActiveHand(ev.shotTag ? 0.9 : 0.55, ev.shotTag ? 60 : 35);
        if (ev.shotTag === 'curve') {
          this.triggerShockwave(ev.x, ev.z, '#00f5d4', now);
          this.triggerCallout('CURVE SHOT!', '#00f5d4');
        } else if (ev.shotTag === 'smash') {
          this.triggerShockwave(ev.x, ev.z, '#ff2e97', now);
          this.triggerCallout('POWER SMASH!', '#ff2e97');
        } else {
          this.triggerShockwave(ev.x, ev.z, '#00f5d4', now);
        }
      } else if (ev.type === 'paddle-p2') {
        this.sound.playPaddleHit(ev.rally, pan, false);
        this.flashPaddle('p2');
        this.triggerShockwave(ev.x, ev.z, '#ff2e97', now);
        if (ev.shotTag === 'smash') this.triggerCallout('RIVAL SMASH!', '#ff2e97');
        else if (ev.shotTag === 'curve') this.triggerCallout('RIVAL CURVE!', '#ff2e97');
      } else if (ev.type === 'wall') {
        this.sound.playWallBounce(pan);
        this.triggerShockwave(ev.x, ev.z, '#ffb703', now);
      } else if (ev.type === 'score-p1') {
        this.sound.playScore(true);
        this.cheerCrowd(1);
        const st = this.engine3d.getState();
        const isMatchPt = st.p1Score === WIN_SCORE_TABLE - 1;
        this.triggerCallout(isMatchPt ? 'MATCH POINT!' : 'POINT!', '#00f5d4');
        if (this.mode() === 'ai' && !this.mp.role()) {
          this.triggerAiQuip(Math.abs(ev.x) > TABLE_HALF_W * 0.6 ? 'NICE CORNER!' : 'TOO FAST!');
        }
      } else if (ev.type === 'score-p2') {
        this.sound.playScore(false);
        this.cheerCrowd(0.6);
        this.pulseActiveHand(0.3, 120);
        this.triggerCallout('RIVAL POINT', '#ff2e97');
        if (this.mode() === 'ai' && !this.mp.role()) {
          this.triggerAiQuip('GOTCHA!');
        }
      }
    }
    if (this.engine3d.getState().winner) {
      this.sound.setSceneActive(false);
    }
  }

  private cheerCrowd(amount: number): void {
    this.sound.playCrowdCheer(amount);
    const arena = (this.vrArena?.nativeElement as unknown as { components?: Record<string, { cheer?: (a: number) => void }> })
      ?.components?.['vrmg-volley-arena'];
    arena?.cheer?.(amount);
  }

  private triggerShockwave(x: number, z: number, color: string, now: number): void {
    this.shockwaveColor.set(color);
    this.shockwaveStart = now;
    this.shockwaveUntil = now + 280;
    const wave = this.vrShockwave?.nativeElement.object3D;
    if (wave) {
      wave.position.set(x, 0.004, z);
      wave.scale.set(0.35, 0.35, 0.35);
      wave.visible = true;
    }
  }

  private handle2dAudio(): void {
    const st = this.engine2d.getState();
    const pan = (st.ballX / PONG_WIDTH) * 2 - 1;
    if (st.rally > this.prev2dRally) {
      this.sound.playPaddleHit(st.rally, pan, st.ballVX > 0);
    }
    if (st.p1Score > this.prev2dP1) {
      this.sound.playScore(true);
    } else if (st.p2Score > this.prev2dP2) {
      this.sound.playScore(false);
    }
    this.prev2dRally = st.rally;
    this.prev2dP1 = st.p1Score;
    this.prev2dP2 = st.p2Score;
    if (st.winner) {
      this.sound.setSceneActive(false);
    }
  }

  private reset2dAudioTrackers(): void {
    this.prev2dRally = 0;
    this.prev2dP1 = 0;
    this.prev2dP2 = 0;
  }

  private syncSignals(): void {
    if (this.viewMode() === 'vr') {
      const st = this.engine3d.getState();
      this.p1Score.set(st.p1Score);
      this.p2Score.set(st.p2Score);
      this.rally.set(st.rally);
      this.bestRally.set(st.bestRally);
      this.paused.set(st.paused);
      this.winner.set(st.winner);
      this.approaching.set(st.approachingPlayer);
      this.shotTag.set(st.shotTag);
      this.serving.set(st.serveDelay > 0);
    } else {
      const st = this.engine2d.getState();
      this.p1Score.set(st.p1Score);
      this.p2Score.set(st.p2Score);
      this.rally.set(st.rally);
      this.bestRally.set(st.bestRally);
      this.paused.set(st.paused);
      this.winner.set(st.winner);
      this.approaching.set(false);
      this.shotTag.set(st.shotTag);
      this.serving.set(st.serveDelay > 0);
    }
  }

  requestOnlineRematch(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.mp.requestRematch();
  }

  winnerHeading(): string {
    const w = this.winner();
    if (!w) return '';
    if (this.mp.role()) {
      if (this.viewMode() === 'vr') {
        return (w === 'P1' ? this.mp.localName() : this.mp.opponentName()) + ' Wins!';
      }
      const leftName = this.mp.hostName() || 'Host';
      const rightName = this.mp.guestName() || 'Guest';
      return (w === 'P1' ? leftName : rightName) + ' Wins!';
    }
    if (w === 'P1') return 'Player 1 Wins!';
    return this.mode() === 'ai' ? 'AI Wins!' : 'Player 2 Wins!';
  }

  private triggerCallout(text: string, color: string): void {
    this.calloutBanner.set({ text, color });
    if (this.calloutTimer) clearTimeout(this.calloutTimer);
    this.calloutTimer = setTimeout(() => this.calloutBanner.set(null), 1100);
  }

  private triggerAiQuip(text: string): void {
    this.aiQuip.set(text);
    if (this.aiQuipTimer) clearTimeout(this.aiQuipTimer);
    this.aiQuipTimer = setTimeout(() => this.aiQuip.set(null), 2200);
  }

  private flashPaddle(side: 'p1' | 'p2'): void {
    if (side === 'p1') {
      this.p1Flash.set(true);
      if (this.p1FlashTimer) clearTimeout(this.p1FlashTimer);
      this.p1FlashTimer = setTimeout(() => this.p1Flash.set(false), 150);
    } else {
      this.p2Flash.set(true);
      if (this.p2FlashTimer) clearTimeout(this.p2FlashTimer);
      this.p2FlashTimer = setTimeout(() => this.p2Flash.set(false), 150);
    }
  }

  private clearEffectTimers(): void {
    if (this.calloutTimer) clearTimeout(this.calloutTimer);
    if (this.aiQuipTimer) clearTimeout(this.aiQuipTimer);
    if (this.p1FlashTimer) clearTimeout(this.p1FlashTimer);
    if (this.p2FlashTimer) clearTimeout(this.p2FlashTimer);
    this.calloutTimer = null;
    this.aiQuipTimer = null;
    this.p1FlashTimer = null;
    this.p2FlashTimer = null;
    this.calloutBanner.set(null);
    this.aiQuip.set(null);
    this.p1Flash.set(false);
    this.p2Flash.set(false);
  }

  private syncVrEntities(now: number): void {
    const st = this.engine3d.getState();
    const paddleY = 0;
    const ballY = BALL_R;

    this.vrP1?.nativeElement.object3D?.position.set(st.p1X, paddleY, st.p1Z);
    this.vrP2?.nativeElement.object3D?.position.set(st.p2X, paddleY, st.p2Z);
    this.syncOpponentRobot(st.p2X, st.p2Z, now);

    const serveBlink = st.serveDelay > 0 && !this.reducedMotion() && Math.floor(now / 150) % 2 === 0;
    const ballObj = this.vrBall?.nativeElement.object3D;
    if (ballObj) {
      ballObj.position.set(st.ballX, ballY, st.ballZ);
      ballObj.visible = !serveBlink;
    }

    // Tether from the paddle up to the hand, so the link between hand and paddle reads clearly.
    const tether = this.vrTether?.nativeElement.object3D;
    if (tether) {
      const handAbove = this.lastHandY !== null ? this.lastHandY - this.tableTopY() : 0;
      // Starts at the top of the paddle's grip (0.126 m).
      const length = handAbove - 0.126;
      const show = this.xrPresenting() && length > 0.04;
      tether.visible = show;
      if (show) {
        tether.position.set(st.p1X, 0.126 + length / 2, st.p1Z);
        tether.scale.set(1, length, 1);
      }
    }

    const reticleObj = this.vrReticle?.nativeElement.object3D;
    if (reticleObj) {
      const showReticle = st.approachingPlayer && st.ballZ > -TABLE_HALF_L * 0.5 && !st.winner;
      reticleObj.visible = showReticle;
      if (showReticle) {
        reticleObj.position.set(st.predictedX, 0.004, st.p1Z - PADDLE_DEPTH);
      }
    }

    const trailEls = this.vrTrails?.toArray() ?? [];
    for (let i = 0; i < trailEls.length; i++) {
      const pt = st.trail[i];
      const obj = trailEls[i].nativeElement.object3D;
      if (!obj) continue;
      obj.visible = Boolean(pt) && st.serveDelay === 0;
      if (pt) obj.position.set(pt.x, ballY, pt.z);
    }

    const waveObj = this.vrShockwave?.nativeElement.object3D;
    if (waveObj) {
      if (now < this.shockwaveUntil) {
        waveObj.visible = true;
        const progress = Math.max(0, Math.min(1, (now - this.shockwaveStart) / 280));
        const scale = this.reducedMotion() ? 1.0 : 0.35 + progress * 2.1;
        waveObj.scale.set(scale, 1, scale);
      } else {
        waveObj.visible = false;
      }
    }
  }

  /** The rigged robot's right arm, found by node name once its model has loaded. */
  onOpponentModelLoaded(event: Event): void {
    const root = (event as CustomEvent<{ model?: ThreeObjectLike }>).detail?.model;
    const shoulder = root?.getObjectByName?.('ArmR');
    const forearm = root?.getObjectByName?.('ForearmR');
    this.robotArm =
      shoulder && forearm
        ? { shoulder, forearm, shoulderRest: shoulder.rotation.x, forearmRest: forearm.rotation.x }
        : null;
  }

  /**
   * The robot follows its paddle: the body slides so its right hand sits over the grip and leans in
   * a little when the paddle moves forward; two-bone IK closes the remaining gap with the arm.
   */
  private syncOpponentRobot(paddleX: number, paddleZ: number, now: number): void {
    const homePaddleZ = -(TABLE_HALF_L - PADDLE_HOME_INSET);
    const lean = Math.max(0, paddleZ - homePaddleZ) * 0.5;
    const bob = this.reducedMotion() ? 0 : Math.sin(now * 0.0024) * 0.008;
    const rootX = paddleX - ROBOT_HAND_X;
    const rootY = this.opponentBaseY + bob;
    const rootZ = this.opponentZ + lean;
    this.vrOpponentAvatar?.nativeElement.object3D?.position.set(rootX, rootY, rootZ);

    if (!this.robotArm) return;
    const pose = solveRobotArm({ y: ROBOT_GRIP_HEIGHT - rootY, z: paddleZ - rootZ });
    this.robotArm.shoulder.rotation.x = this.robotArm.shoulderRest + pose.shoulder;
    this.robotArm.forearm.rotation.x = this.robotArm.forearmRest + pose.elbow;
  }

  private draw2d(): void {
    const canvas = this.courtCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = this.engine2d.getState();
    if (!st.paused && !st.winner) {
      this.trail2d.unshift({ x: st.ballX, y: st.ballY });
      if (this.trail2d.length > 10) this.trail2d.length = 10;
    }

    ctx.fillStyle = '#071422';
    ctx.fillRect(0, 0, PONG_WIDTH / 2, PONG_HEIGHT);
    ctx.fillStyle = '#16071d';
    ctx.fillRect(PONG_WIDTH / 2, 0, PONG_WIDTH / 2, PONG_HEIGHT);

    ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, PONG_WIDTH - 4, PONG_HEIGHT - 4);

    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(155, 93, 229, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PONG_WIDTH / 2, 0);
    ctx.lineTo(PONG_WIDTH / 2, PONG_HEIGHT);
    ctx.stroke();
    ctx.restore();

    const ballTint = st.shotTag === 'curve' ? '#00f5d4' : st.shotTag === 'smash' ? '#ff2e97' : '#ffb703';
    for (let i = this.trail2d.length - 1; i >= 0; i--) {
      const pt = this.trail2d[i];
      const ratio = 1 - i / this.trail2d.length;
      ctx.save();
      ctx.globalAlpha = ratio * 0.42;
      ctx.fillStyle = ballTint;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, (BALL_SIZE / 2) * ratio, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = '#00f5d4';
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = 16;
    ctx.fillRect(24, st.p1Y, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ff2e97';
    ctx.shadowColor = '#ff2e97';
    ctx.shadowBlur = 16;
    ctx.fillRect(PONG_WIDTH - 24 - PADDLE_WIDTH, st.p2Y, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.restore();

    const servePulse = st.serveDelay > 0 ? 3 + Math.sin(performance.now() * 0.02) * 2 : 1;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = ballTint;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(st.ballX, st.ballY, BALL_SIZE / 2 + servePulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
