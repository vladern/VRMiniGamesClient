import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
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
import { readXrThumbstick } from '../../../../../shared/utils/vr-controller.helper';
import { RoomSocialPanelComponent } from '../../../../shared/room-social-panel/room-social-panel.component';
import {
  GameboyShellComponent,
  type GameboyDirection,
  prefersHandheldLayout,
} from '../../../../shared/gameboy-shell/gameboy-shell.component';
import type { ScoreEntry } from '../../../../../shared/domain/score/score';
import {
  BOARD_COLS,
  BOARD_ROWS,
  PIECE_COLORS,
  TetrisEngine,
  calculateGarbageToSend,
  createPiece,
  deserializeBoard,
  serializeBoard,
} from '../domain/tetris.engine';
import {
  TETRIS_GLB_ASSETS,
  type VrPieceTransform,
  buildActivePieceModel,
  buildNextPieceModel,
} from './scene/tetris-vr-model.helper';

const CELL_SIZE = 26;
const VR_CELL = 0.22;

interface VrCube {
  key: string;
  position: string;
  color: string;
  opacity: number;
  emissive: number;
  wireframe?: boolean;
}

interface HardDropBeam {
  x: number;
  centerY: number;
  height: number;
  bottomY: number;
  color: string;
}

interface LineClearShard {
  startPos: string;
  endPos: string;
  endRot: string;
  color: string;
}

interface LineClearBanner {
  y: number;
  label: string;
  color: string;
}

interface XrGamepadLike {
  axes?: readonly number[];
  buttons?: readonly { pressed: boolean }[];
}

interface XrInputSourceLike {
  handedness?: string;
  gamepad?: XrGamepadLike;
}

interface XrSessionLike {
  inputSources?: Iterable<XrInputSourceLike>;
  requestAnimationFrame?: (callback: (time: number, frame?: unknown) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

interface AFrameSceneLike extends HTMLElement {
  is?: (state: string) => boolean;
  renderer?: {
    xr?: {
      isPresenting?: boolean;
      getSession?: () => XrSessionLike | null;
    };
  };
}

interface AFrameLaserLike extends HTMLElement {
  components?: {
    raycaster?: {
      intersections?: unknown[];
    };
  };
}

interface ThreeVector3Like {
  x: number;
  y: number;
  z: number;
}

interface ThreeBox3Like {
  min: ThreeVector3Like;
  max: ThreeVector3Like;
}

interface ThreeGeometryLike {
  boundingBox: ThreeBox3Like | null;
  computeBoundingBox: () => void;
}

interface ThreePedestalMaterialLike {
  color?: { set: (value: string) => void };
  emissive?: { set: (value: string) => void };
  emissiveIntensity?: number;
  emissiveMap?: unknown;
  map?: unknown;
  roughness?: number;
  metalness?: number;
  needsUpdate?: boolean;
}

interface ThreeObjectLike {
  isMesh?: boolean;
  geometry?: ThreeGeometryLike;
  material?: ThreePedestalMaterialLike | ThreePedestalMaterialLike[] | unknown;
  traverse: (cb: (node: ThreeObjectLike) => void) => void;
}

interface AFrameComponentContext {
  el: HTMLElement & { getObject3D: (type: string) => ThreeObjectLike | undefined };
  data: { color: string; intensity: number };
  applyTint?: () => void;
}

interface AFrameThreeLike {
  Color: new (color: string) => unknown;
  ShaderMaterial: new (params: Record<string, unknown>) => unknown;
  MeshStandardMaterial: new (params: Record<string, unknown>) => unknown;
  CanvasTexture: new (canvas: HTMLCanvasElement) => {
    wrapS: number;
    wrapT: number;
    repeat: { set: (x: number, y: number) => void };
  };
  RepeatWrapping: number;
  DoubleSide: number;
  AdditiveBlending: number;
}

interface AFrameGlobalLike {
  THREE?: AFrameThreeLike;
  components: Record<string, unknown>;
  registerComponent: (name: string, definition: Record<string, unknown>) => void;
}

let sharedNeonBoxTexture: unknown | null = null;
let sharedGhostBoxTexture: unknown | null = null;
let sharedQuadGridCanvas: HTMLCanvasElement | null = null;

function getNeonBoxTexture(three: AFrameThreeLike): unknown | null {
  if (sharedNeonBoxTexture) return sharedNeonBoxTexture;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#a4a4a4';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 54, 54);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 58, 58);

  sharedNeonBoxTexture = new three.CanvasTexture(canvas);
  return sharedNeonBoxTexture;
}

function getGhostBoxTexture(three: AFrameThreeLike): unknown | null {
  if (sharedGhostBoxTexture) return sharedGhostBoxTexture;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, 57, 57);

  sharedGhostBoxTexture = new three.CanvasTexture(canvas);
  return sharedGhostBoxTexture;
}

function getQuadGridTexture(three: AFrameThreeLike, cols: number, rows: number): unknown | null {
  if (typeof document === 'undefined') return null;
  if (!sharedQuadGridCanvas) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 3);
    ctx.fillRect(0, 0, 3, 64);
    sharedQuadGridCanvas = canvas;
  }

  const tex = new three.CanvasTexture(sharedQuadGridCanvas);
  tex.wrapS = three.RepeatWrapping;
  tex.wrapT = three.RepeatWrapping;
  tex.repeat.set(cols, rows);
  return tex;
}

function ensureNeonTintComponent(): void {
  const aframe = (globalThis as { AFRAME?: AFrameGlobalLike }).AFRAME;
  if (!aframe?.THREE) return;
  const THREE = aframe.THREE;

  if (!aframe.components['vrmg-neon-tint']) {
    aframe.registerComponent('vrmg-neon-tint', {
      schema: {
        color: { type: 'color', default: '#00f5d4' },
        intensity: { type: 'number', default: 1.0 },
      },
      init(this: AFrameComponentContext) {
        this.applyTint = () => {
          const mesh = this.el.getObject3D('mesh');
          if (!mesh) return;
          mesh.traverse((node) => {
            if (!node.isMesh || !node.geometry) return;
            if (!node.geometry.boundingBox) {
              node.geometry.computeBoundingBox();
            }
            const box = node.geometry.boundingBox;
            const maxY = box
              ? Math.max(Math.abs(box.min.y), Math.abs(box.max.y), 0.1)
              : 0.35;

            node.material = new THREE.ShaderMaterial({
              uniforms: {
                uColor: { value: new THREE.Color(this.data.color) },
                uMaxY: { value: maxY },
                uIntensity: { value: this.data.intensity },
              },
              vertexShader: `
                varying float vLocalY;
                varying vec3 vViewNormal;
                varying vec3 vViewPos;
                void main() {
                  vLocalY = position.y;
                  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                  vViewPos = -mvPos.xyz;
                  vViewNormal = normalize(normalMatrix * normal);
                  gl_Position = projectionMatrix * mvPos;
                }
              `,
              fragmentShader: `
                uniform vec3 uColor;
                uniform float uMaxY;
                uniform float uIntensity;
                varying float vLocalY;
                varying vec3 vViewNormal;
                varying vec3 vViewPos;
                void main() {
                  float depthRatio = abs(vLocalY) / uMaxY;
                  float rimMask = smoothstep(0.76, 0.89, depthRatio);
                  vec3 n = normalize(vViewNormal);
                  vec3 v = normalize(vViewPos);
                  float fresnel = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 1.6);
                  float edgeGlow = clamp(max(rimMask, fresnel * 0.9), 0.0, 1.0);
                  vec3 darkCore = uColor * 0.40;
                  vec3 neonRim = uColor * (1.15 * uIntensity) + vec3(0.18);
                  vec3 finalColor = mix(darkCore, neonRim, edgeGlow);
                  gl_FragColor = vec4(finalColor, 1.0);
                }
              `,
            });
          });
        };
        this.el.addEventListener('model-loaded', this.applyTint);
      },
      update(this: AFrameComponentContext) {
        this.applyTint?.();
      },
      remove(this: AFrameComponentContext) {
        if (this.applyTint) {
          this.el.removeEventListener('model-loaded', this.applyTint);
        }
      },
    });
  }

  if (!aframe.components['vrmg-neon-box']) {
    aframe.registerComponent('vrmg-neon-box', {
      schema: {
        color: { type: 'color', default: '#00f5d4' },
        intensity: { type: 'number', default: 0.9 },
      },
      init(this: AFrameComponentContext) {
        this.applyTint = () => {
          const mesh = this.el.getObject3D('mesh');
          if (!mesh) return;
          const tex = getNeonBoxTexture(THREE);
          mesh.traverse((node) => {
            if (!node.isMesh) return;
            node.material = new THREE.MeshStandardMaterial({
              color: new THREE.Color(this.data.color),
              emissive: new THREE.Color(this.data.color),
              emissiveIntensity: this.data.intensity,
              map: tex,
              emissiveMap: tex,
              roughness: 0.25,
              metalness: 0.15,
            });
          });
        };
        this.applyTint();
      },
      update(this: AFrameComponentContext) {
        this.applyTint?.();
      },
    });
  }

  if (!aframe.components['vrmg-holo-beam']) {
    aframe.registerComponent('vrmg-holo-beam', {
      schema: {
        color: { type: 'color', default: '#00f5d4' },
        opacity: { type: 'number', default: 0.34 },
      },
      init(this: AFrameComponentContext) {
        this.applyTint = () => {
          const mesh = this.el.getObject3D('mesh');
          if (!mesh) return;
          mesh.traverse((node) => {
            if (!node.isMesh) return;
            node.material = new THREE.ShaderMaterial({
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              uniforms: {
                uColor: { value: new THREE.Color(this.data.color) },
                uOpacity: { value: (this.data as unknown as { opacity: number }).opacity ?? 0.34 },
              },
              vertexShader: `
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `,
              fragmentShader: `
                uniform vec3 uColor;
                uniform float uOpacity;
                varying vec2 vUv;
                void main() {
                  float fade = pow(1.0 - clamp(vUv.y, 0.0, 1.0), 1.65);
                  gl_FragColor = vec4(uColor, fade * uOpacity);
                }
              `,
            });
          });
        };
        this.applyTint();
      },
      update(this: AFrameComponentContext) {
        this.applyTint?.();
      },
    });
  }

  if (!aframe.components['vrmg-pedestal-lit']) {
    aframe.registerComponent('vrmg-pedestal-lit', {
      schema: {
        emissive: { type: 'color', default: '#33587a' },
        intensity: { type: 'number', default: 0.9 },
      },
      init(this: AFrameComponentContext) {
        this.applyTint = () => {
          const mesh = this.el.getObject3D('mesh');
          if (!mesh) return;
          const data = this.data as unknown as { emissive: string; intensity: number };
          mesh.traverse((node) => {
            if (!node.isMesh || !node.material) return;
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            for (const rawMat of mats) {
              const mat = rawMat as ThreePedestalMaterialLike;
              mat.color?.set('#e2eeff');
              if (mat.emissive) {
                mat.emissive.set(data.emissive);
                mat.emissiveMap = mat.map ?? null;
                mat.emissiveIntensity = data.intensity;
              }
              if (typeof mat.roughness === 'number') mat.roughness = 0.34;
              if (typeof mat.metalness === 'number') mat.metalness = 0.48;
              mat.needsUpdate = true;
            }
          });
        };
        this.el.addEventListener('model-loaded', this.applyTint);
      },
      update(this: AFrameComponentContext) {
        this.applyTint?.();
      },
      remove(this: AFrameComponentContext) {
        if (this.applyTint) {
          this.el.removeEventListener('model-loaded', this.applyTint);
        }
      },
    });
  }

  if (!aframe.components['vrmg-ghost-box']) {
    aframe.registerComponent('vrmg-ghost-box', {
      schema: {
        color: { type: 'color', default: '#00f5d4' },
        opacity: { type: 'number', default: 0.78 },
      },
      init(this: AFrameComponentContext) {
        this.applyTint = () => {
          const mesh = this.el.getObject3D('mesh');
          if (!mesh) return;
          const tex = getGhostBoxTexture(THREE);
          const data = this.data as unknown as { color: string; opacity: number };
          mesh.traverse((node) => {
            if (!node.isMesh) return;
            node.material = new THREE.MeshStandardMaterial({
              color: new THREE.Color(data.color),
              emissive: new THREE.Color(data.color),
              emissiveIntensity: 1.25,
              map: tex,
              emissiveMap: tex,
              transparent: true,
              opacity: data.opacity,
              depthWrite: false,
            });
          });
        };
        this.applyTint();
      },
      update(this: AFrameComponentContext) {
        this.applyTint?.();
      },
    });
  }

  if (!aframe.components['vrmg-quad-grid']) {
    aframe.registerComponent('vrmg-quad-grid', {
      schema: {
        cols: { type: 'number', default: 10 },
        rows: { type: 'number', default: 20 },
        color: { type: 'color', default: '#00f5d4' },
        opacity: { type: 'number', default: 0.32 },
        intensity: { type: 'number', default: 0.9 },
      },
      init(this: AFrameComponentContext) {
        this.applyTint = () => {
          const mesh = this.el.getObject3D('mesh');
          if (!mesh) return;
          const data = this.data as unknown as {
            cols: number;
            rows: number;
            color: string;
            opacity: number;
            intensity: number;
          };
          const tex = getQuadGridTexture(THREE, data.cols, data.rows);
          mesh.traverse((node) => {
            if (!node.isMesh) return;
            node.material = new THREE.MeshStandardMaterial({
              color: new THREE.Color(data.color),
              emissive: new THREE.Color(data.color),
              emissiveIntensity: data.intensity,
              map: tex,
              emissiveMap: tex,
              transparent: true,
              opacity: data.opacity,
              roughness: 0.95,
              metalness: 0,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
          });
        };
        this.applyTint();
      },
      update(this: AFrameComponentContext) {
        this.applyTint?.();
      },
    });
  }
}

function ensureResponsiveViewportMeta(): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && meta.getAttribute('content') !== 'width=device-width, initial-scale=1') {
    meta.setAttribute('content', 'width=device-width, initial-scale=1');
  }
}

@Component({
  selector: 'vrmg-tetris-page',
  standalone: true,
  imports: [RouterLink, FormsModule, GameboyShellComponent, RoomSocialPanelComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <a routerLink="/" class="back-link mono">← Back to Arcade Hub</a>
          <h1>Cyber Blocks <span class="vr-tag mono">Stereoscopic VR Cockpit + PC</span></h1>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="btn"
            [class.btn-primary]="viewMode() === 'vr'"
            [class.btn-ghost]="viewMode() !== 'vr'"
            (click)="setViewMode('vr', $event)"
          >
            VR 3D Cockpit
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
          <button type="button" class="btn btn-ghost" (click)="togglePause($event)">
            {{ paused() ? 'Resume (P)' : 'Pause (P)' }}
          </button>
          <button type="button" class="btn btn-pink" (click)="restart($event)">Restart</button>
        </div>
      </div>

      <!-- Compact Mobile Telemetry Strip (visible above board on narrow screens) -->
      <div class="mobile-stats card mono">
        <span>SCORE <strong class="cyan">{{ score() }}</strong></span>
        <span>LINES <strong>{{ lines() }}</strong></span>
        <span>LVL <strong class="pink">{{ level() }}</strong></span>
      </div>

      <div class="vs-bar card mono">
        @if (mp.status() === 'idle') {
          <span class="vs-title">ONLINE VS</span>
          <button type="button" class="btn btn-primary btn-sm" (click)="hostVsRoom($event)">+ Host VS Room</button>
          <input
            type="text"
            [(ngModel)]="roomCodeInput"
            (keydown.enter)="joinVsRoom($event)"
            placeholder="Room code (ROOM-XXXX)"
            class="vs-input mono"
          />
          <button type="button" class="btn btn-pink btn-sm" (click)="joinVsRoom($event)">Join</button>
          @if (mp.error()) {
            <span class="vs-err">{{ mp.error() }}</span>
          }
        } @else {
          <span class="vs-pill cyan">{{ mp.roomId() }}</span>
          <span>{{ mp.role() === 'host' ? 'HOST' : 'GUEST' }} · {{ mp.transport().toUpperCase() }}</span>
          @if (mp.roomExpired()) {
            <span class="amber">Room expired</span>
          } @else if (mp.status() === 'waiting') {
            <span class="amber">Waiting for opponent...</span>
            <button type="button" class="btn btn-primary btn-sm" (click)="copyInviteLink($event)">
              {{ copiedInvite() ? 'Copied!' : 'Copy Invite' }}
            </button>
          } @else {
            <span>VS <strong class="pink">{{ mp.opponentName() }}</strong> · {{ opponentScore() }} pts · <span class="amber">Series {{ mp.myWins() }}-{{ mp.opponentWins() }}</span></span>
          }
          <button type="button" class="btn btn-ghost btn-sm" (click)="leaveVsRoom($event)">Leave VS</button>
        }
      </div>

      <div class="game-grid">
        <vrmg-gameboy-shell
          accent="cyan"
          gameTitle="CYBER BLOCKS"
          [modeTag]="viewMode() === 'vr' ? 'VR 3D' : '2D'"
          bLabel="ROTATE"
          aLabel="DROP"
          selectLabel="MUSIC"
          [startLabel]="paused() ? 'RESUME' : 'PAUSE'"
          [paused]="paused()"
          [viewMode]="viewMode()"
          (viewChange)="setViewMode($event)"
          (dpadTap)="onGameboyDpadTap($event)"
          (pressB)="rotate()"
          (pressA)="hardDrop()"
          (pressSelect)="toggleMusic()"
          (pressStart)="togglePause()"
        >
          <div gbScreen class="stage-card card">
          @if (viewMode() === 'vr') {
            <div class="vr-stage">
              <a-scene
                #vrScene
                embedded
                renderer="antialias: true; colorManagement: true"
                vr-mode-ui="enabled: true"
                background="color: #070514"
                fog="type: exponential; color: #090618; density: 0.048"
                (enter-vr)="onEnterVr()"
                (exit-vr)="onExitVr()"
              >
                <a-assets timeout="10000">
                  <a-asset-item id="tetris-model-I" src="/models/tetris/pieza-I.glb"></a-asset-item>
                  <a-asset-item id="tetris-model-O" src="/models/tetris/pieza-o.glb"></a-asset-item>
                  <a-asset-item id="tetris-model-T" src="/models/tetris/pieza-t.glb"></a-asset-item>
                  <a-asset-item id="tetris-model-S" src="/models/tetris/pieza-s.glb"></a-asset-item>
                  <a-asset-item id="tetris-model-Z" src="/models/tetris/pieza-z.glb"></a-asset-item>
                  <a-asset-item id="tetris-model-J" src="/models/tetris/pieza-j.glb"></a-asset-item>
                  <a-asset-item id="tetris-model-L" src="/models/tetris/pieza-L.glb"></a-asset-item>
                  <a-asset-item id="tetris-next-pedestal" src="/models/tetris/next-hologram.glb"></a-asset-item>
                </a-assets>
                <a-sky color="#070514"></a-sky>
                <a-light type="ambient" color="#4a3b7a" intensity="0.85"></a-light>
                <a-light type="directional" color="#d8e8ff" intensity="0.85" position="1.2 4.2 2.8"></a-light>
                <a-light type="point" color="#00f5d4" intensity="2.2" distance="14" position="0 3.2 -3.6"></a-light>
                <a-light type="point" color="#ff2e97" intensity="1.8" distance="14" position="0 1.4 -4.2"></a-light>
                <a-light type="point" color="#9b5de5" intensity="3.6" distance="20" position="-3.4 3.5 -6.5"></a-light>
                <a-light type="point" color="#9b5de5" intensity="3.6" distance="20" position="3.4 3.5 -6.5"></a-light>

                <!-- Deep Stereoscopic Synthwave Floor (glossy dark base + cyan grid) -->
                <a-plane
                  position="0 -0.02 -7"
                  rotation="-90 0 0"
                  width="36"
                  height="36"
                  material="color: #0e1830; emissive: #09152c; emissiveIntensity: 0.5; metalness: 0.15; roughness: 0.42"
                ></a-plane>
                <a-plane
                  position="0 0 -7"
                  rotation="-90 0 0"
                  width="30"
                  height="30"
                  vrmg-quad-grid="cols: 30; rows: 30; color: #00f5d4; opacity: 0.42; intensity: 1.05"
                ></a-plane>

                <!-- Purple Horizon Haze Glow (fades upward behind the corridor) -->
                <a-plane
                  position="0 3.2 -17"
                  width="34"
                  height="8"
                  vrmg-holo-beam="color: #9b5de5; opacity: 0.62"
                ></a-plane>
                <a-plane
                  position="0 1.6 -16.8"
                  width="34"
                  height="3.2"
                  vrmg-holo-beam="color: #ff2e97; opacity: 0.30"
                ></a-plane>

                <!-- Symmetrical Synthwave Architectural Corridor Pillars with Neon Edge Strips -->
                @for (p of corridorPillars; track $index) {
                  <a-box
                    width="0.92"
                    height="9.5"
                    depth="0.92"
                    [attr.position]="p.x + ' 4.2 ' + p.z"
                    material="color: #26144a; emissive: #3d186b; emissiveIntensity: 0.34; roughness: 0.55; metalness: 0.2"
                  ></a-box>
                  <a-box
                    width="0.05"
                    height="9.5"
                    depth="0.05"
                    [attr.position]="p.stripX + ' 4.2 ' + (p.z + 0.47)"
                    [attr.material]="'color: ' + p.strip + '; emissive: ' + p.strip + '; emissiveIntensity: 1.5'"
                  ></a-box>
                }

                <!-- Raised Neon Dais Under The Well -->
                <a-box
                  [attr.width]="boardCols * vrCell + 1.7"
                  height="0.3"
                  depth="2.5"
                  position="0 0.15 -4.6"
                  material="color: #0a0f24; emissive: #0b1030; emissiveIntensity: 0.4; roughness: 0.6; metalness: 0.2"
                ></a-box>
                <a-box [attr.width]="boardCols * vrCell + 1.72" height="0.03" depth="0.03" position="0 0.3 -3.35" material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 1.4"></a-box>
                <a-box [attr.width]="boardCols * vrCell + 1.72" height="0.025" depth="0.025" position="0 0.012 -3.35" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.3"></a-box>
                <a-box [attr.width]="boardCols * vrCell + 2.3" height="0.02" depth="0.04" position="0 0.012 -3.05" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.35"></a-box>
                <a-box [attr.width]="boardCols * vrCell + 2.3" height="0.02" depth="0.04" position="0 0.012 -6.15" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.35"></a-box>
                <a-box width="0.04" height="0.02" depth="3.1" [attr.position]="(-(boardCols * vrCell + 2.3) / 2) + ' 0.012 -4.6'" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.35"></a-box>
                <a-box width="0.04" height="0.02" depth="3.1" [attr.position]="((boardCols * vrCell + 2.3) / 2) + ' 0.012 -4.6'" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.35"></a-box>

                <!-- Deep Recessed 3D Voxel Well Shaft (Z = -4.5m, 0.82m deep tunnel) -->
                <a-entity position="0 2.55 -4.5">
                  <!-- Back Wall (deep at z = -0.65, matte to avoid round specular hotspots) -->
                  <a-plane
                    [attr.width]="boardCols * vrCell + 0.04"
                    [attr.height]="boardRows * vrCell + 0.04"
                    position="0 0 -0.66"
                    material="color: #050816; opacity: 0.96; roughness: 1; metalness: 0"
                  ></a-plane>
                  <a-plane
                    [attr.width]="boardCols * vrCell"
                    [attr.height]="boardRows * vrCell"
                    position="0 0 -0.65"
                    vrmg-quad-grid="cols: 10; rows: 20; color: #00f5d4; opacity: 0.42; intensity: 1.1"
                  ></a-plane>

                  <!-- Left Inner Tunnel Wall + Perspective Grid -->
                  <a-plane
                    width="0.84"
                    [attr.height]="boardRows * vrCell + 0.04"
                    rotation="0 90 0"
                    [attr.position]="(-boardCols * vrCell / 2 - 0.02) + ' 0 -0.24'"
                    material="color: #060a1c; opacity: 0.92; side: double"
                  ></a-plane>
                  <a-plane
                    width="0.84"
                    [attr.height]="boardRows * vrCell"
                    rotation="0 90 0"
                    [attr.position]="(-boardCols * vrCell / 2 - 0.015) + ' 0 -0.24'"
                    vrmg-quad-grid="cols: 4; rows: 20; color: #00f5d4; opacity: 0.34; intensity: 0.8"
                  ></a-plane>

                  <!-- Right Inner Tunnel Wall + Perspective Grid -->
                  <a-plane
                    width="0.84"
                    [attr.height]="boardRows * vrCell + 0.04"
                    rotation="0 -90 0"
                    [attr.position]="(boardCols * vrCell / 2 + 0.02) + ' 0 -0.24'"
                    material="color: #060a1c; opacity: 0.92; side: double"
                  ></a-plane>
                  <a-plane
                    width="0.84"
                    [attr.height]="boardRows * vrCell"
                    rotation="0 -90 0"
                    [attr.position]="(boardCols * vrCell / 2 + 0.015) + ' 0 -0.24'"
                    vrmg-quad-grid="cols: 4; rows: 20; color: #00f5d4; opacity: 0.34; intensity: 0.8"
                  ></a-plane>

                  <!-- Bottom Inner Floor + Perspective Grid -->
                  <a-plane
                    [attr.width]="boardCols * vrCell + 0.04"
                    height="0.84"
                    rotation="-90 0 0"
                    [attr.position]="'0 ' + (-boardRows * vrCell / 2 - 0.02) + ' -0.24'"
                    material="color: #060a1c; opacity: 0.94"
                  ></a-plane>
                  <a-plane
                    [attr.width]="boardCols * vrCell"
                    height="0.84"
                    rotation="-90 0 0"
                    [attr.position]="'0 ' + (-boardRows * vrCell / 2 - 0.015) + ' -0.24'"
                    vrmg-quad-grid="cols: 10; rows: 4; color: #00f5d4; opacity: 0.36; intensity: 0.85"
                  ></a-plane>

                  <!-- Top Inner Ceiling + Perspective Grid -->
                  <a-plane
                    [attr.width]="boardCols * vrCell"
                    height="0.84"
                    rotation="90 0 0"
                    [attr.position]="'0 ' + (boardRows * vrCell / 2 + 0.015) + ' -0.24'"
                    vrmg-quad-grid="cols: 10; rows: 4; color: #00f5d4; opacity: 0.26; intensity: 0.7"
                  ></a-plane>

                  <!-- Inner Bright Cyan Vertical Neon Rails (entrance z = +0.18, extend above the well) -->
                  <a-box width="0.042" [attr.height]="boardRows * vrCell + 1.4" depth="0.06" [attr.position]="(-boardCols * vrCell / 2 - 0.055) + ' 0.63 0.18'" material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 1.45"></a-box>
                  <a-box width="0.042" [attr.height]="boardRows * vrCell + 1.4" depth="0.06" [attr.position]="(boardCols * vrCell / 2 + 0.055) + ' 0.63 0.18'" material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 1.45"></a-box>
                  <!-- Outer Bright Magenta Vertical Neon Rails (taller) -->
                  <a-box width="0.036" [attr.height]="boardRows * vrCell + 2.2" depth="0.05" [attr.position]="(-boardCols * vrCell / 2 - 0.15) + ' 0.96 0.12'" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.35; opacity: 0.94; transparent: true"></a-box>
                  <a-box width="0.036" [attr.height]="boardRows * vrCell + 2.2" depth="0.05" [attr.position]="(boardCols * vrCell / 2 + 0.15) + ' 0.96 0.12'" material="color: #ff85c0; emissive: #ff2e97; emissiveIntensity: 1.35; opacity: 0.94; transparent: true"></a-box>

                  <!-- Sleek Bottom Neon Border -->
                  <a-box [attr.width]="boardCols * vrCell + 0.15" height="0.036" depth="0.05" [attr.position]="'0 ' + (-boardRows * vrCell / 2 - 0.05) + ' 0.18'" material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 1.35"></a-box>

                  @for (cube of vrBoardCubes(); track $index) {
                    <a-box
                      [attr.position]="cube.position"
                      [attr.width]="vrCell - 0.024"
                      [attr.height]="vrCell - 0.024"
                      [attr.depth]="vrCell - 0.01"
                      [attr.vrmg-neon-box]="'color: ' + cube.color + '; intensity: 1.0'"
                    ></a-box>
                  }

                  <a-entity [attr.visible]="!gameOver()">
                    @for (cube of vrGhostCubes(); track $index) {
                      <a-box
                        [attr.position]="cube.position"
                        [attr.width]="vrCell - 0.024"
                        [attr.height]="vrCell - 0.024"
                        [attr.depth]="vrCell - 0.01"
                        [attr.vrmg-ghost-box]="'color: ' + cube.color + '; opacity: 0.78'"
                      ></a-box>
                    }
                  </a-entity>

                  <!-- 3D Cylindrical Guide Laser From Active Piece To Landing Spot -->
                  <a-entity [attr.visible]="vrGuideBeam().visible">
                    <a-cylinder
                      [attr.position]="vrGuideBeam().x + ' ' + vrGuideBeam().centerY + ' 0.04'"
                      radius="0.016"
                      [attr.height]="vrGuideBeam().height"
                      [attr.material]="'color: #ffffff; emissive: ' + vrGuideBeam().color + '; emissiveIntensity: 1.5; opacity: 0.78; transparent: true; depthWrite: false'"
                    ></a-cylinder>
                    <a-cylinder
                      [attr.position]="vrGuideBeam().x + ' ' + vrGuideBeam().centerY + ' 0.04'"
                      radius="0.052"
                      [attr.height]="vrGuideBeam().height"
                      [attr.material]="'color: ' + vrGuideBeam().color + '; emissive: ' + vrGuideBeam().color + '; emissiveIntensity: 1.1; opacity: 0.22; transparent: true; depthWrite: false'"
                    ></a-cylinder>
                  </a-entity>

                  @if (vrActiveModel(); as activeModel) {
                    <a-entity
                      [attr.position]="activeModel.position"
                      [attr.rotation]="activeModel.rotationZ"
                    >
                      <a-entity [attr.rotation]="activeModel.flipRotation">
                        <a-entity
                          [attr.gltf-model]="activeModel.assetRef"
                          [attr.vrmg-neon-tint]="'color: ' + activeModel.color + '; intensity: 1.05'"
                          rotation="90 0 0"
                          [attr.scale]="activeModel.scale"
                        ></a-entity>
                      </a-entity>
                    </a-entity>
                  }

                  @if (hardDropBeam(); as beam) {
                    <a-cylinder
                      [attr.position]="beam.x + ' ' + beam.centerY + ' 0.06'"
                      radius="0.042"
                      [attr.height]="beam.height"
                      [attr.material]="'color: #ffffff; emissive: ' + beam.color + '; emissiveIntensity: 1.5; opacity: 0.85; transparent: true; depthWrite: false'"
                    ></a-cylinder>
                    <a-cylinder
                      [attr.position]="beam.x + ' ' + beam.centerY + ' 0.06'"
                      radius="0.13"
                      [attr.height]="beam.height"
                      [attr.material]="'color: ' + beam.color + '; emissive: ' + beam.color + '; emissiveIntensity: 1.1; opacity: 0.28; transparent: true; depthWrite: false'"
                    ></a-cylinder>
                    <a-torus
                      [attr.position]="beam.x + ' ' + beam.bottomY + ' 0.08'"
                      rotation="75 0 0"
                      radius="0.22"
                      radius-tubular="0.018"
                      [attr.material]="'color: #ffffff; emissive: ' + beam.color + '; emissiveIntensity: 1.4; opacity: 0.9; transparent: true'"
                      [attr.animation]="reducedMotion() ? null : 'property: scale; from: 0.4 0.4 0.4; to: 2.4 2.4 2.4; dur: 220; easing: easeOutQuad'"
                    ></a-torus>
                    @for (sp of hardDropSparks; track $index) {
                      <a-octahedron
                        radius="0.032"
                        [attr.position]="beam.x + ' ' + beam.bottomY + ' 0.08'"
                        [attr.material]="'color: #ffffff; emissive: ' + beam.color + '; emissiveIntensity: 1.5'"
                        [attr.animation__pos]="reducedMotion() ? null : 'property: position; from: ' + beam.x + ' ' + beam.bottomY + ' 0.08; to: ' + (beam.x + sp.dx) + ' ' + (beam.bottomY + sp.dy) + ' ' + sp.dz + '; dur: 240; easing: easeOutCubic'"
                        [attr.animation__scale]="reducedMotion() ? null : 'property: scale; from: 1 1 1; to: 0.05 0.05 0.05; dur: 240; easing: easeInQuad'"
                      ></a-octahedron>
                    }
                  }

                  @for (ry of clearedRowYs(); track $index) {
                    <a-box
                      [attr.position]="'0 ' + ry + ' 0.04'"
                      [attr.width]="boardCols * vrCell + 0.45"
                      [attr.height]="vrCell * 1.1"
                      depth="0.34"
                      material="color: #ffffff; emissive: #00f5d4; emissiveIntensity: 1.4; opacity: 0.92; transparent: true"
                      [attr.animation]="reducedMotion() ? null : 'property: scale; from: 0.3 1.1 1; to: 1.55 0.05 2.0; dur: 520; easing: easeOutExpo'"
                    ></a-box>
                    <a-torus
                      [attr.position]="'0 ' + ry + ' 0.06'"
                      rotation="78 0 0"
                      radius="0.35"
                      radius-tubular="0.022"
                      material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 1.4; opacity: 0.92; transparent: true"
                      [attr.animation]="reducedMotion() ? null : 'property: scale; from: 0.35 0.35 0.35; to: 3.8 2.4 2.4; dur: 580; easing: easeOutQuad'"
                    ></a-torus>
                  }

                  @for (shard of lineClearShards(); track $index) {
                    <a-octahedron
                      radius="0.06"
                      [attr.position]="shard.startPos"
                      [attr.material]="'color: #ffffff; emissive: ' + shard.color + '; emissiveIntensity: 1.4'"
                      [attr.animation__pos]="reducedMotion() ? null : 'property: position; from: ' + shard.startPos + '; to: ' + shard.endPos + '; dur: 680; easing: easeOutCubic'"
                      [attr.animation__rot]="reducedMotion() ? null : 'property: rotation; to: ' + shard.endRot + '; dur: 680; easing: linear'"
                      [attr.animation__scale]="reducedMotion() ? null : 'property: scale; from: 1.15 1.15 1.15; to: 0.01 0.01 0.01; dur: 680; easing: easeInQuad'"
                    ></a-octahedron>
                  }

                  @if (lineClearBanner(); as banner) {
                    <a-light
                      type="point"
                      [attr.color]="banner.color"
                      intensity="3.2"
                      distance="5.5"
                      [attr.position]="'0 ' + banner.y + ' 0.65'"
                    ></a-light>
                    <a-text
                      [attr.value]="banner.label"
                      align="center"
                      [attr.color]="banner.color"
                      width="4.2"
                      [attr.position]="'0 ' + (banner.y + 0.25) + ' 0.42'"
                      [attr.animation]="reducedMotion() ? null : 'property: position; from: 0 ' + banner.y + ' 0.42; to: 0 ' + (banner.y + 0.85) + ' 0.55; dur: 740; easing: easeOutCubic'"
                    ></a-text>
                  }
                  @if (mp.status() !== 'idle') {
                    <a-entity position="0 2.48 0.18">
                      <a-plane width="2.2" height="0.34" material="color: #070c1e; opacity: 0.88; transparent: true"></a-plane>
                      <a-text
                        [attr.value]="'YOU ' + score() + '   |   SERIES ' + mp.myWins() + ' - ' + mp.opponentWins()"
                        align="center"
                        color="#00f5d4"
                        width="3.2"
                        position="0 0 0.02"
                      ></a-text>
                    </a-entity>
                    @if (mp.myReaction(); as myRx) {
                      <a-entity position="0 2.86 0.25">
                        <a-plane width="2.1" height="0.34" material="color: #091826; opacity: 0.94; transparent: true"></a-plane>
                        <a-box width="2.14" height="0.025" depth="0.02" position="0 0.17 0.01" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1"></a-box>
                        <a-text [attr.value]="myRx.text" align="center" color="#ffffff" width="2.8" position="0 0 0.02"></a-text>
                      </a-entity>
                    }
                    @if (attackFlash(); as atk) {
                      <a-entity position="-1.42 0.25 0.15">
                        <a-cylinder
                          radius="0.045"
                          height="1.65"
                          rotation="0 0 90"
                          [attr.material]="'color: ' + (atk.dir === 'out' ? '#00f5d4' : '#ff2e97') + '; emissive: ' + (atk.dir === 'out' ? '#00f5d4' : '#ff2e97') + '; emissiveIntensity: 1.4; opacity: 0.86; transparent: true'"
                        ></a-cylinder>
                        <a-text
                          [attr.value]="(atk.dir === 'out' ? 'SENT +' : 'INCOMING +') + atk.count + ' LINES!'"
                          align="center"
                          [attr.color]="atk.dir === 'out' ? '#00f5d4' : '#ff2e97'"
                          width="3.2"
                          position="0 0.28 0.08"
                        ></a-text>
                      </a-entity>
                    }
                  }
                </a-entity>

                <!-- Left Cockpit Slot: Telemetry Monolith in Solo, Live 3D Rival Well + Avatar in VS -->
                @if (mp.status() === 'idle') {
                  <a-entity position="-2.25 2.55 -3.8" rotation="0 28 0">
                    <a-entity
                      gltf-model="url(/models/tetris/telemetry-monolith.glb)"
                      vrmg-model-tint="color: #00f5d4; emissive: #00f5d4; intensity: 0.72; metalness: 0.6; roughness: 0.28"
                      position="0 0 -0.02"
                    ></a-entity>
                    <a-plane width="1.45" height="1.65" material="color: #091024; opacity: 0.82; transparent: true"></a-plane>
                    <a-box width="1.48" height="0.035" depth="0.04" position="0 0.83 0.01" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.8"></a-box>
                    <a-box width="1.48" height="0.035" depth="0.04" position="0 -0.83 0.01" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.8"></a-box>
                    <a-text value="TELEMETRY" align="center" color="#00f5d4" width="2.8" position="0 0.58 0.02"></a-text>
                    <a-text [attr.value]="'SCORE: ' + score()" align="center" color="#ffffff" width="2.9" position="0 0.2 0.02"></a-text>
                    <a-text [attr.value]="'LINES: ' + lines()" align="center" color="#d8e8ff" width="2.7" position="0 -0.15 0.02"></a-text>
                    <a-text [attr.value]="'LEVEL: ' + level()" align="center" color="#ff2e97" width="2.9" position="0 -0.5 0.02"></a-text>
                    @for (bar of telemetryBars; track $index) {
                      <a-box
                        width="0.1"
                        height="0.14"
                        depth="0.02"
                        [attr.position]="bar.x + ' -0.7 0.02'"
                        [attr.scale]="'1 ' + bar.h + ' 1'"
                        [attr.material]="'color: ' + bar.color + '; emissive: ' + bar.color + '; emissiveIntensity: 1.1'"
                        [attr.animation]="reducedMotion() ? null : 'property: scale; from: 1 ' + bar.h + ' 1; to: 1 ' + (1.15 - bar.h) + ' 1; dir: alternate; loop: true; dur: ' + bar.dur + '; easing: easeInOutSine'"
                      ></a-box>
                    }
                  </a-entity>
                } @else {
                  <a-entity position="-2.48 2.38 -4.25" rotation="0 26 0">
                    <!-- Floating 3D Rival Hologram Avatar (Shared Low-Poly GLB) -->
                    <a-entity
                      position="0 1.66 0.14"
                      [attr.animation]="reducedMotion() ? null : 'property: position; from: 0 1.62 0.14; to: 0 1.72 0.14; dir: alternate; loop: true; dur: 2100; easing: easeInOutSine'"
                    >
                      <a-entity
                        gltf-model="url(/models/shared/cyber-avatar.glb)"
                        scale="0.88 0.88 0.88"
                        [attr.vrmg-model-tint]="'color: #ff2e97; emissive: #ff2e97; intensity: ' + (mp.opponentReaction() ? '1.3' : '0.78') + '; opacity: 0.92; metalness: 0.55; roughness: 0.3'"
                      ></a-entity>
                      <a-box width="0.28" height="0.07" depth="0.04" position="0 0.27 0.21" material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 1.4"></a-box>
                    </a-entity>

                    <!-- Opponent Floating 3D Speech / Emote Bubble -->
                    @if (mp.opponentReaction(); as oppRx) {
                      <a-entity position="0 2.34 0.2">
                        <a-plane width="2.0" height="0.38" material="color: #18081f; opacity: 0.94; transparent: true"></a-plane>
                        <a-box width="2.04" height="0.028" depth="0.02" position="0 0.19 0.01" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 1.15"></a-box>
                        <a-text [attr.value]="oppRx.text" align="center" color="#ffffff" width="2.75" position="0 0 0.02"></a-text>
                      </a-entity>
                    }

                    <a-text
                      [attr.value]="mp.opponentName() + ' · ' + opponentScore() + ' PTS'"
                      align="center"
                      color="#ff85c0"
                      width="3.0"
                      position="0 1.24 0.14"
                    ></a-text>

                    <!-- Live 3D Rival Well -->
                    <a-entity scale="0.54 0.54 0.54">
                      <a-plane
                        [attr.width]="boardCols * vrCell + 0.08"
                        [attr.height]="boardRows * vrCell + 0.08"
                        position="0 0 -0.18"
                        material="color: #070514; opacity: 0.94"
                      ></a-plane>
                      <a-plane
                        [attr.width]="boardCols * vrCell"
                        [attr.height]="boardRows * vrCell"
                        position="0 0 -0.17"
                        [attr.vrmg-quad-grid]="'cols: 10; rows: 20; color: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; opacity: 0.4; intensity: 1.0'"
                      ></a-plane>
                      <a-box
                        width="0.05"
                        [attr.height]="boardRows * vrCell + 0.12"
                        depth="0.06"
                        [attr.position]="(-boardCols * vrCell / 2 - 0.05) + ' 0 0.05'"
                        [attr.material]="'color: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; emissive: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; emissiveIntensity: 1.25'"
                      ></a-box>
                      <a-box
                        width="0.05"
                        [attr.height]="boardRows * vrCell + 0.12"
                        depth="0.06"
                        [attr.position]="(boardCols * vrCell / 2 + 0.05) + ' 0 0.05'"
                        [attr.material]="'color: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; emissive: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; emissiveIntensity: 1.25'"
                      ></a-box>
                      <a-box
                        [attr.width]="boardCols * vrCell + 0.14"
                        height="0.05"
                        depth="0.06"
                        [attr.position]="'0 ' + (-boardRows * vrCell / 2 - 0.05) + ' 0.05'"
                        [attr.material]="'color: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; emissive: ' + (opponentDanger() ? '#ff3355' : '#ff2e97') + '; emissiveIntensity: 1.25'"
                      ></a-box>
                      @for (cube of vrOpponentCubes(); track cube.key) {
                        <a-box
                          [attr.position]="cube.position"
                          [attr.width]="vrCell - 0.026"
                          [attr.height]="vrCell - 0.026"
                          [attr.depth]="vrCell - 0.02"
                          [attr.vrmg-neon-box]="'color: ' + cube.color + '; intensity: 0.95'"
                        ></a-box>
                      }
                    </a-entity>
                  </a-entity>
                }

                <!-- Angled Right 3D Rotating Next-Piece Hologram Pedestal (~0.5m above floor, floating) -->
                <a-entity
                  position="1.85 1.88 -3.95"
                  rotation="0 -28 0"
                  [attr.animation]="reducedMotion() ? null : 'property: position; from: 1.85 1.83 -3.95; to: 1.85 1.95 -3.95; dir: alternate; loop: true; dur: 2400; easing: easeInOutSine'"
                >
                  <a-text value="NEXT HOLOGRAM" align="center" color="#ffb703" width="2.4" position="0 0.56 0.22"></a-text>

                  <!-- 3D Pedestal Base Model -->
                  @if (vrNextModel()) {
                    <a-entity
                      gltf-model="url(/models/tetris/next-hologram.glb)"
                      vrmg-pedestal-lit="emissive: #4a7ba8; intensity: 0.22"
                      position="0 -0.76 0.12"
                      scale="0.48 0.48 0.48"
                    ></a-entity>
                  }

                  <!-- Top Pedestal Glowing Neon Rings -->
                  <a-ring
                    position="0 -0.63 0.12"
                    rotation="-90 0 0"
                    radius-inner="0.18"
                    radius-outer="0.23"
                    material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1.4; opacity: 0.95; transparent: true; side: double"
                  ></a-ring>
                  <a-ring
                    position="0 -0.632 0.12"
                    rotation="-90 0 0"
                    radius-inner="0.09"
                    radius-outer="0.14"
                    material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 1.2; opacity: 0.6; transparent: true; side: double"
                  ></a-ring>

                  <!-- Lower Halo Rings Beneath Pedestal (3 cascading desynchronized rings) -->
                  <a-ring
                    position="0 -0.94 0.12"
                    rotation="-90 0 0"
                    radius-inner="0.24"
                    radius-outer="0.29"
                    material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1.15; opacity: 0.82; transparent: true; side: double"
                    [attr.animation]="reducedMotion() ? null : 'property: position; from: 0 -0.98 0.12; to: 0 -0.89 0.12; dir: alternate; loop: true; dur: 1700; easing: easeInOutSine'"
                  ></a-ring>
                  <a-ring
                    position="0 -1.07 0.12"
                    rotation="-90 0 0"
                    radius-inner="0.19"
                    radius-outer="0.23"
                    material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 1.05; opacity: 0.62; transparent: true; side: double"
                    [attr.animation]="reducedMotion() ? null : 'property: position; from: 0 -1.12 0.12; to: 0 -1.01 0.12; dir: alternate; loop: true; dur: 2050; delay: 320; easing: easeInOutSine'"
                  ></a-ring>
                  <a-ring
                    position="0 -1.20 0.12"
                    rotation="-90 0 0"
                    radius-inner="0.14"
                    radius-outer="0.17"
                    material="color: #9bf6ff; emissive: #00f5d4; emissiveIntensity: 0.95; opacity: 0.44; transparent: true; side: double"
                    [attr.animation]="reducedMotion() ? null : 'property: position; from: 0 -1.26 0.12; to: 0 -1.13 0.12; dir: alternate; loop: true; dur: 2500; delay: 640; easing: easeInOutSine'"
                  ></a-ring>

                  <!-- Volumetric Holographic Light Cone (starts at pedestal ring, flares upward) -->
                  <a-entity
                    geometry="primitive: cone; radiusBottom: 0.21; radiusTop: 0.48; height: 0.98; openEnded: true"
                    position="0 -0.14 0.12"
                    vrmg-holo-beam="color: #00f5d4; opacity: 0.36"
                  ></a-entity>
                  <a-light
                    type="point"
                    color="#00f5d4"
                    intensity="1.7"
                    distance="2.8"
                    position="0 -0.40 0.12"
                  ></a-light>
                  <a-light
                    type="point"
                    color="#c8e6ff"
                    intensity="3.4"
                    distance="2.8"
                    position="0.85 -0.15 0.95"
                  ></a-light>

                  <a-entity
                    position="0 0.08 0.12"
                    [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 0 360 0; loop: true; dur: 7500; easing: linear'"
                  >
                    @if (vrNextModel(); as nextModel) {
                      <a-entity [attr.rotation]="nextModel.flipRotation">
                        <a-entity
                          [attr.gltf-model]="nextModel.assetRef"
                          [attr.vrmg-neon-tint]="'color: ' + nextModel.color + '; intensity: 1.05'"
                          rotation="90 0 0"
                          [attr.scale]="nextModel.scale"
                        ></a-entity>
                      </a-entity>
                    }
                  </a-entity>
                </a-entity>

                <!-- Camera + VR Laser Controllers -->
                <a-entity [attr.position]="isVrMode() ? '0 0 0.35' : '0 0.75 0.35'">
                  <a-camera position="0 1.6 0" look-controls="mouseEnabled: false; touchEnabled: false" wasd-controls="enabled: false"></a-camera>
                  <a-entity #vrLaserLeft laser-controls="hand: left" raycaster="objects: .vr-btn; far: 25" line="color: #00f5d4; opacity: 0.85"></a-entity>
                  <a-entity #vrLaserRight laser-controls="hand: right" raycaster="objects: .vr-btn; far: 25" line="color: #ff2e97; opacity: 0.85"></a-entity>
                </a-entity>
              </a-scene>
              <p class="vr-tip mono">
                PC: Arrows/WASD + Space · VR Headset: Thumbstick Move/Drop · A/X Rotate · B/Y/Grip Hard Drop
              </p>
            </div>
          } @else {
            <div class="board-2d" [class.vs-dual]="mp.status() !== 'idle'">
              <div class="vs-pane">
                @if (mp.status() !== 'idle') {
                  <div class="vs-pane-head mono">
                    <span class="avatar-dot cyan-bg">{{ mp.localName().slice(0, 1).toUpperCase() }}</span>
                    <span>{{ mp.localName() }}</span>
                    <strong class="cyan">{{ score() }}</strong>
                  </div>
                  @if (mp.myReaction(); as myRx) {
                    <div class="bubble-2d mono">{{ myRx.text }}</div>
                  }
                }
                <canvas
                  #boardCanvas
                  [width]="boardWidth"
                  [height]="boardHeight"
                  class="game-canvas"
                ></canvas>
              </div>

              @if (mp.status() !== 'idle') {
                <div class="vs-divider mono">
                  <span class="vs-badge">VS</span>
                  <strong class="amber">{{ mp.myWins() }} - {{ mp.opponentWins() }}</strong>
                  @if (attackFlash(); as atk) {
                    <span class="atk-pill" [class.in]="atk.dir === 'in'">
                      {{ atk.dir === 'out' ? '+' + atk.count + '→' : '←+' + atk.count }}
                    </span>
                  }
                </div>
                <div class="vs-pane rival">
                  <div class="vs-pane-head mono">
                    <span class="avatar-dot pink-bg">{{ mp.opponentName().slice(0, 1).toUpperCase() }}</span>
                    <span>{{ mp.opponentName() }}</span>
                    <strong class="pink">{{ opponentScore() }}</strong>
                  </div>
                  @if (mp.opponentReaction(); as oppRx) {
                    <div class="bubble-2d pink-bubble mono">{{ oppRx.text }}</div>
                  }
                  <canvas
                    #opponentCanvas
                    width="200"
                    height="400"
                    class="game-canvas rival-canvas"
                    [class.danger]="opponentDanger()"
                  ></canvas>
                </div>
              }
            </div>
          }

          @if (mp.roomExpired()) {
            <div class="overlay">
              <div class="overlay-box card" role="alert">
                <p class="eyebrow mono">ONLINE VS LOBBY</p>
                <h2>This room has expired</h2>
                <p class="pause-sub mono">Your friend can't join {{ mp.roomId() }} anymore. Create a new room and send them the new code.</p>
                <div class="overlay-actions">
                  <button type="button" class="btn btn-primary" (click)="hostVsRoom($event)">Create a new room</button>
                  <button type="button" class="btn btn-ghost" (click)="leaveVsRoom($event)">Play without a room</button>
                </div>
              </div>
            </div>
          } @else if (mp.status() === 'waiting') {
            <div class="overlay">
              <div class="overlay-box card">
                <p class="eyebrow mono">ONLINE VS LOBBY</p>
                <h2>Waiting for Opponent</h2>
                <p class="final-score mono">{{ mp.roomId() }}</p>
                <p class="pause-sub mono">Share this room code or open another tab to join</p>
                <div class="overlay-actions">
                  <button type="button" class="btn btn-primary" (click)="copyInviteLink($event)">
                    {{ copiedInvite() ? 'Invite Link Copied!' : 'Copy Invite Link' }}
                  </button>
                  <button type="button" class="btn btn-ghost" (click)="leaveVsRoom($event)">Cancel Room</button>
                </div>
              </div>
            </div>
          }

          @if (paused() && !gameOver() && !vsResult() && mp.status() !== 'waiting') {
            <div class="overlay">
              <div class="overlay-box card">
                <p class="eyebrow mono">GAME PAUSED</p>
                <h2>Paused</h2>
                <p class="pause-sub mono">Press P or click below to resume stacking</p>
                <div class="overlay-actions">
                  <button type="button" class="btn btn-primary" (click)="togglePause($event)">
                    Resume Game
                  </button>
                  <button type="button" class="btn btn-ghost" (click)="restart($event)">Restart</button>
                </div>
              </div>
            </div>
          }

          @if (gameOver() || vsResult()) {
            <div class="overlay">
              <div class="overlay-box card">
                <p class="eyebrow mono">{{ vsResult() ? 'ONLINE VS COMPLETE' : 'SESSION COMPLETE' }}</p>
                <h2>
                  @if (vsResult() === 'win') {
                    Victory!
                  } @else if (vsResult() === 'lose') {
                    Defeat
                  } @else {
                    Game Over
                  }
                </h2>
                @if (vsResult()) {
                  <p class="pause-sub mono">
                    {{ vsResult() === 'win' ? mp.opponentName() + ' topped out' : mp.opponentName() + ' wins the round' }}
                    · Series {{ mp.myWins() }} - {{ mp.opponentWins() }}
                  </p>
                }
                <p class="final-score mono">{{ score() }} pts · Lvl {{ level() }}</p>
                <div class="overlay-actions">
                  <button
                    type="button"
                    class="btn btn-primary"
                    [disabled]="submitting() || submitted() || score() <= 0"
                    (click)="submitScore()"
                  >
                    @if (submitted()) {
                      Score Saved ✓
                    } @else if (submitting()) {
                      Saving...
                    } @else if (score() <= 0) {
                      Score ≥ 1 pt to Submit
                    } @else {
                      Submit to Leaderboard
                    }
                  </button>
                  @if (mp.role()) {
                    <button
                      type="button"
                      class="btn btn-pink"
                      [disabled]="mp.rematchRequestedBy() === mp.role()"
                      (click)="requestVsRematch($event)"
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
                    <button type="button" class="btn btn-ghost" (click)="restart($event)">Play Again</button>
                  }
                </div>
              </div>
            </div>
          }
          </div>

          <div gbHud class="gb-lcd mono">
            <span>SCR <strong class="cyan">{{ score() }}</strong></span>
            <span>LNS <strong>{{ lines() }}</strong></span>
            <span>LVL <strong class="pink">{{ level() }}</strong></span>
            <span>NXT <strong class="amber">{{ nextPieceType() }}</strong></span>
          </div>
        </vrmg-gameboy-shell>

        <aside class="hud-column">
          @if (mp.status() !== 'idle') {
            <vrmg-room-social-panel />
          }

          <div class="card hud-card controls-card">
            <span class="label mono">CONTROLS (PC & TOUCH)</span>
            <p class="hint">← / → Move · ↑ Rotate · ↓ Soft Drop · Space Hard Drop · P Pause</p>
            <div class="touch-pad">
              <button type="button" class="btn btn-ghost" (click)="moveLeft($event)">←</button>
              <button type="button" class="btn btn-ghost" (click)="rotate($event)">↻</button>
              <button type="button" class="btn btn-ghost" (click)="moveRight($event)">→</button>
              <button type="button" class="btn btn-ghost" (click)="softDrop($event)">↓</button>
              <button type="button" class="btn btn-primary span-2" (click)="hardDrop($event)">HARD DROP</button>
            </div>
          </div>

          <div class="card hud-card stats-card">
            <div class="stat-row">
              <span class="label mono">SCORE</span>
              <strong class="value mono cyan">{{ score() }}</strong>
            </div>
            <div class="stat-row">
              <span class="label mono">LINES</span>
              <strong class="value mono">{{ lines() }}</strong>
            </div>
            <div class="stat-row">
              <span class="label mono">LEVEL</span>
              <strong class="value mono pink">{{ level() }}</strong>
            </div>
          </div>

          <div class="card hud-card next-card">
            <span class="label mono">NEXT PIECE</span>
            <canvas #nextCanvas width="120" height="90" class="next-canvas"></canvas>
          </div>

          <div class="card hud-card">
            <span class="label mono">TOP SCORES</span>
            @if (leaderboard().length === 0) {
              <p class="hint">No scores yet.</p>
            } @else {
              <ol class="mini-board">
                @for (entry of leaderboard(); track entry.id) {
                  <li>
                    <span>{{ entry.playerName }}</span>
                    <strong class="mono cyan">{{ entry.score }}</strong>
                  </li>
                }
              </ol>
            }
          </div>
        </aside>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .game-shell { max-width: 1120px; margin: 0 auto; padding: 1.25rem 1.25rem 3rem; scroll-margin-top: 4.5rem; }
    .game-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 0.85rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .back-link { font-size: 0.8rem; color: var(--neon-cyan); display: inline-block; margin-bottom: 0.3rem; }
    h1 { margin: 0; font-size: 1.7rem; display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .vr-tag { font-size: 0.72rem; padding: 0.25rem 0.55rem; border-radius: 6px; background: rgba(0, 245, 212, 0.14); color: var(--neon-cyan); border: 1px solid rgba(0, 245, 212, 0.35); }
    .header-actions { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .mobile-stats { display: none; }
    .vs-bar { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; padding: 0.55rem 0.85rem; margin-bottom: 0.85rem; font-size: 0.78rem; }
    .vs-title { color: var(--neon-cyan); font-weight: 700; letter-spacing: 0.06em; }
    .vs-pill { padding: 0.16rem 0.5rem; border-radius: 999px; background: rgba(0, 245, 212, 0.12); border: 1px solid rgba(0, 245, 212, 0.35); }
    .vs-input { background: #0a0c14; border: 1px solid var(--border-subtle); border-radius: 6px; padding: 0.32rem 0.55rem; color: var(--text-primary); font-size: 0.78rem; width: 150px; }
    .vs-err { color: var(--neon-pink); }
    .btn-sm { padding: 0.32rem 0.65rem; font-size: 0.76rem; }
    .game-grid { display: grid; grid-template-columns: 1fr 290px; gap: 1.25rem; align-items: start; }
    .stage-card { position: relative; padding: 0.9rem; overflow: hidden; }
    .vr-stage { display: flex; flex-direction: column; gap: 0.5rem; }
    a-scene { width: 100%; height: 530px; display: block; border-radius: 12px; overflow: hidden; border: 1px solid rgba(0, 245, 212, 0.28); box-shadow: 0 0 36px rgba(0, 245, 212, 0.08); }
    .vr-tip { margin: 0; font-size: 0.75rem; color: var(--text-muted); text-align: center; }
    .board-2d { display: flex; justify-content: center; align-items: flex-start; gap: 0.65rem; padding: 0.35rem; }
    .vs-pane { position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.35rem; }
    .vs-pane-head { display: flex; align-items: center; gap: 0.4rem; font-size: 0.74rem; padding: 0.2rem 0.55rem; border-radius: 999px; background: rgba(10, 15, 32, 0.88); border: 1px solid var(--border-subtle); }
    .avatar-dot { width: 18px; height: 18px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.68rem; font-weight: 700; color: #050811; }
    .cyan-bg { background: var(--neon-cyan); }
    .pink-bg { background: var(--neon-pink); }
    .bubble-2d { position: absolute; top: 2rem; z-index: 6; max-width: 190px; padding: 0.25rem 0.55rem; border-radius: 10px; font-size: 0.72rem; background: rgba(7, 18, 32, 0.94); border: 1px solid var(--neon-cyan); color: #fff; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45); pointer-events: none; text-align: center; }
    .pink-bubble { background: rgba(26, 7, 29, 0.94); border-color: var(--neon-pink); }
    .vs-divider { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.35rem; align-self: center; font-size: 0.78rem; padding: 0.25rem; }
    .vs-badge { padding: 0.18rem 0.45rem; border-radius: 999px; background: rgba(155, 93, 229, 0.2); border: 1px solid rgba(155, 93, 229, 0.5); color: #fff; font-weight: 700; }
    .atk-pill { font-size: 0.68rem; padding: 0.15rem 0.42rem; border-radius: 999px; background: rgba(0, 245, 212, 0.18); border: 1px solid var(--neon-cyan); color: var(--neon-cyan); }
    .atk-pill.in { background: rgba(255, 46, 151, 0.2); border-color: var(--neon-pink); color: var(--neon-pink); }
    .rival-canvas { border-color: rgba(255, 46, 151, 0.38); }
    .rival-canvas.danger { border-color: #ff3355; box-shadow: 0 0 22px rgba(255, 51, 85, 0.4); }
    .game-canvas { background: #060811; border-radius: 10px; border: 1px solid rgba(0, 245, 212, 0.25); box-shadow: 0 0 30px rgba(0, 245, 212, 0.08); max-width: 100%; height: auto; }
    .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 17, 0.84); border-radius: var(--radius-lg); padding: 1rem; z-index: 10; }
    .overlay-box { text-align: center; padding: 1.4rem; max-width: 300px; width: 100%; }
    .eyebrow { font-size: 0.72rem; color: var(--neon-pink); letter-spacing: 0.12em; margin: 0 0 0.35rem; }
    .pause-sub { font-size: 0.8rem; color: var(--text-muted); margin: 0.4rem 0 1.1rem; }
    .final-score { font-size: 1.25rem; color: var(--neon-cyan); margin: 0.5rem 0 1.2rem; }
    .overlay-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .hud-column { display: flex; flex-direction: column; gap: 0.9rem; }
    .hud-card { padding: 0.95rem 1.1rem; }
    .stat-row { display: flex; justify-content: space-between; align-items: center; padding: 0.28rem 0; }
    .label { font-size: 0.74rem; color: var(--text-muted); letter-spacing: 0.08em; display: block; }
    .value { font-size: 1.2rem; }
    .cyan { color: var(--neon-cyan); }
    .pink { color: var(--neon-pink); }
    .amber { color: var(--neon-amber); }
    .gb-lcd { display: none; }
    .next-canvas { display: block; margin: 0.55rem auto 0; background: #060811; border-radius: 8px; border: 1px solid var(--border-subtle); }
    .hint { font-size: 0.8rem; color: var(--text-muted); margin: 0.4rem 0 0.65rem; line-height: 1.4; }
    .touch-pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.45rem; }
    .touch-pad button { touch-action: manipulation; user-select: none; }
    .span-2 { grid-column: span 2; }
    .mini-board { margin: 0.55rem 0 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.86rem; }
    .mini-board li { display: flex; justify-content: space-between; gap: 0.5rem; }
    @media (max-width: 880px) {
      .game-shell { padding: 0.65rem 0.75rem 2rem; }
      h1 { font-size: 1.3rem; }
      .game-header { margin-bottom: 0.55rem; }
      .header-actions .btn { padding: 0.4rem 0.65rem; font-size: 0.78rem; }
      .mobile-stats { display: flex; justify-content: space-around; padding: 0.45rem 0.75rem; margin-bottom: 0.55rem; font-size: 0.78rem; }
      .game-grid { grid-template-columns: 1fr; gap: 0.65rem; }
      .stage-card { padding: 0.5rem; }
      a-scene { height: 280px; }
      .game-canvas { max-height: 285px; width: auto; }
      .vr-tip, .hint, .stats-card { display: none; }
      .hud-card { padding: 0.65rem 0.8rem; }
      .touch-pad { margin-top: 0.4rem; gap: 0.35rem; }
      .touch-pad button { padding: 0.5rem 0.4rem; font-size: 0.82rem; }
    }
    @media (max-width: 680px) {
      .game-shell { padding: 0.4rem 0.45rem 1.75rem; }
      .game-header, .mobile-stats, .controls-card, .next-card { display: none; }
      .stage-card { padding: 0; border: none; border-radius: 0; background: transparent; backdrop-filter: none; }
      .board-2d { padding: 0; background: #040610; }
      a-scene { height: 240px; border: none; border-radius: 0; box-shadow: none; }
      .game-canvas { max-height: 240px; width: auto; border: none; border-radius: 0; box-shadow: none; }
      .gb-lcd {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.35rem;
        padding: 0.28rem 0.5rem;
        background: rgba(10, 15, 28, 0.92);
        border: 1px solid rgba(0, 245, 212, 0.2);
        border-radius: 6px;
        font-size: 0.68rem;
        color: var(--text-muted);
      }
      .gb-lcd strong { color: var(--text-primary); }
    }
  `],
})
export class TetrisPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('boardCanvas') boardCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('nextCanvas') nextCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('opponentCanvas') opponentCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('vrScene') vrScene?: ElementRef<AFrameSceneLike>;
  @ViewChild('vrLaserLeft') vrLaserLeft?: ElementRef<AFrameLaserLike>;
  @ViewChild('vrLaserRight') vrLaserRight?: ElementRef<AFrameLaserLike>;

  private readonly leaderboardFinder = inject(LeaderboardFinder);
  private readonly scoreSubmitter = inject(ScoreSubmitter);
  private readonly route = inject(ActivatedRoute);
  readonly mp = inject(MatchSession);
  private readonly sound = inject(SOUND_PLAYER);
  private readonly engine = new TetrisEngine();
  private rafId: number | null = null;
  private xrRafId: number | null = null;
  private xrRafSession: XrSessionLike | null = null;
  private lastTick = 0;
  private beamTimeout: ReturnType<typeof setTimeout> | null = null;
  private clearTimeout: ReturnType<typeof setTimeout> | null = null;
  private wasGameOver = false;
  private lastVrMoveAt = 0;
  private lastVrSoftDropAt = 0;
  private vrRotateStickHeld = false;
  private readonly vrPrevButtons = new Map<string, boolean[]>();
  private totalGarbageSent = 0;
  private processedOpponentGarbage = 0;
  private prevMpStatus = 'idle';
  private opponentBoardMatrix: (string | null)[][] = [];
  private vsHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private attackFlashTimer: ReturnType<typeof setTimeout> | null = null;
  private roundWinRecorded = false;
  private lastRematchRound = 0;

  readonly boardCols = BOARD_COLS;
  readonly boardRows = BOARD_ROWS;
  readonly vrCell = VR_CELL;
  readonly tetrisGlbAssets = TETRIS_GLB_ASSETS;
  readonly boardWidth = BOARD_COLS * CELL_SIZE;
  readonly boardHeight = BOARD_ROWS * CELL_SIZE;

  readonly viewMode = signal<'vr' | '2d'>(prefersHandheldLayout() ? '2d' : 'vr');
  readonly isVrMode = signal(false);
  readonly vrBoardCubes = signal<VrCube[]>([]);
  readonly vrGhostCubes = signal<VrCube[]>([]);
  readonly vrActiveModel = signal<VrPieceTransform | null>(null);
  readonly vrNextModel = signal<VrPieceTransform | null>(null);
  readonly hardDropBeam = signal<HardDropBeam | null>(null);
  readonly vrGuideBeam = signal<{ visible: boolean; x: number; centerY: number; height: number; color: string }>({
    visible: false,
    x: 0,
    centerY: 0,
    height: 0.01,
    color: '#00f5d4',
  });
  readonly corridorPillars = [-5.0, -8.5, -12.0, -15.5].flatMap((z, i) => [
    { x: -5.4, z, stripX: -4.93, strip: i % 2 === 0 ? '#ff2e97' : '#9b5de5' },
    { x: 5.4, z, stripX: 4.93, strip: i % 2 === 0 ? '#ff2e97' : '#9b5de5' },
  ]);
  readonly telemetryBars = [
    { x: -0.45, h: 0.55, color: '#00f5d4', dur: 620 },
    { x: -0.3, h: 0.85, color: '#00f5d4', dur: 780 },
    { x: -0.15, h: 0.4, color: '#9b5de5', dur: 540 },
    { x: 0, h: 0.95, color: '#ff2e97', dur: 860 },
    { x: 0.15, h: 0.6, color: '#9b5de5', dur: 700 },
    { x: 0.3, h: 0.75, color: '#00f5d4', dur: 580 },
    { x: 0.45, h: 0.45, color: '#ff2e97', dur: 820 },
  ];
  readonly hardDropSparks = [
    { dx: -0.45, dy: 0.32, dz: 0.32 },
    { dx: -0.22, dy: 0.48, dz: -0.18 },
    { dx: 0.22, dy: 0.48, dz: 0.28 },
    { dx: 0.45, dy: 0.32, dz: -0.15 },
    { dx: -0.38, dy: 0.14, dz: -0.22 },
    { dx: 0.38, dy: 0.14, dz: 0.26 },
    { dx: -0.15, dy: 0.52, dz: 0.38 },
    { dx: 0.15, dy: 0.52, dz: -0.20 },
  ];
  readonly clearedRowYs = signal<number[]>([]);
  readonly lineClearShards = signal<LineClearShard[]>([]);
  readonly lineClearBanner = signal<LineClearBanner | null>(null);
  readonly reducedMotion = signal(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  readonly score = signal(0);
  readonly lines = signal(0);
  readonly level = signal(1);
  readonly nextPieceType = signal('T');
  readonly gameOver = signal(false);
  readonly paused = signal(false);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly leaderboard = signal<ScoreEntry[]>([]);
  readonly opponentScore = signal(0);
  readonly opponentLines = signal(0);
  readonly opponentLevel = signal(1);
  readonly opponentGameOver = signal(false);
  readonly vsResult = signal<'win' | 'lose' | null>(null);
  readonly copiedInvite = signal(false);
  readonly vrOpponentCubes = signal<VrCube[]>([]);
  readonly opponentDanger = signal(false);
  readonly attackFlash = signal<{ dir: 'out' | 'in'; count: number } | null>(null);
  roomCodeInput = '';

  constructor() {
    ensureNeonTintComponent();
    ensureArcadeModelTintComponent();

    effect(() => {
      const nextStatus = this.mp.status();
      if (nextStatus === 'connected' && this.prevMpStatus !== 'connected') {
        this.resetForVsMatch();
      }
      this.prevMpStatus = nextStatus;
    });

    effect(() => {
      const round = this.mp.rematchRound();
      if (round > this.lastRematchRound) {
        this.lastRematchRound = round;
        this.resetForVsMatch();
      }
    });

    effect(() => {
      const opp = this.mp.opponentState();
      if (!opp) return;
      if (typeof opp['score'] === 'number') this.opponentScore.set(opp['score']);
      if (typeof opp['lines'] === 'number') this.opponentLines.set(opp['lines']);
      if (typeof opp['level'] === 'number') this.opponentLevel.set(opp['level']);
      if (typeof opp['board'] === 'string') {
        this.opponentBoardMatrix = deserializeBoard(opp['board']);
        this.syncOpponentVisuals();
      }
      if (typeof opp['garbageSent'] === 'number' && opp['garbageSent'] > this.processedOpponentGarbage) {
        const delta = opp['garbageSent'] - this.processedOpponentGarbage;
        this.processedOpponentGarbage = opp['garbageSent'];
        this.triggerAttackFlash('in', delta);
        if (!this.gameOver() && !this.vsResult()) {
          this.engine.addGarbageLines(delta);
          this.sound.playHardDrop(0);
          this.syncSignals();
          this.draw();
        }
      }
      if (opp['gameOver'] === true) {
        this.opponentGameOver.set(true);
        if (!this.gameOver() && this.vsResult() === null) {
          this.vsResult.set('win');
          this.recordSeriesWin('win');
          if (!this.engine.getState().paused) this.engine.togglePause();
          this.syncSignals();
        }
      }
    });
  }

  async ngAfterViewInit(): Promise<void> {
    ensureNeonTintComponent();
    ensureArcadeModelTintComponent();
    this.sound.setSceneActive(true);

    const qpRoom = this.route.snapshot.queryParamMap.get('room');
    const qpRole = this.route.snapshot.queryParamMap.get('role');
    if (qpRoom && qpRole === 'guest') {
      await this.mp.joinMatch(qpRoom, 'neon-tetris');
    } else if (qpRoom && qpRole === 'host') {
      await this.mp.attachRoom(qpRoom, 'neon-tetris', 'host');
    }

    this.vsHeartbeatTimer = setInterval(() => {
      if (this.mp.status() === 'connected') {
        this.pushMultiplayerState();
      }
    }, 650);

    this.syncSignals();
    this.draw();
    this.lastTick = performance.now();
    this.scheduleNextFrame();

    setTimeout(() => {
      ensureResponsiveViewportMeta();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
    }, 60);

    this.leaderboard.set(await this.leaderboardFinder.run('neon-tetris', 5));
  }

  ngOnDestroy(): void {
    this.sound.setSceneActive(false);
    ensureResponsiveViewportMeta();
    this.cancelScheduledFrames();
    this.mp.leave();
    if (this.beamTimeout) clearTimeout(this.beamTimeout);
    if (this.clearTimeout) clearTimeout(this.clearTimeout);
    if (this.vsHeartbeatTimer) clearInterval(this.vsHeartbeatTimer);
    if (this.attackFlashTimer) clearTimeout(this.attackFlashTimer);
  }

  onEnterVr(): void {
    this.isVrMode.set(true);
    this.vrPrevButtons.clear();
    this.vrRotateStickHeld = false;
    this.lastTick = performance.now();
    this.cancelScheduledFrames();
    this.scheduleNextFrame();
  }

  onExitVr(): void {
    this.isVrMode.set(false);
    this.vrPrevButtons.clear();
    this.vrRotateStickHeld = false;
    this.lastTick = performance.now();
    this.cancelScheduledFrames();
    this.scheduleNextFrame();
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
      this.xrRafId = session.requestAnimationFrame((time: number) => this.loop(time));
    } else {
      this.xrRafSession = null;
      this.xrRafId = null;
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
  }

  onGameboyDpadTap(dir: GameboyDirection): void {
    if (dir === 'left') this.moveLeft();
    else if (dir === 'right') this.moveRight();
    else if (dir === 'down') this.softDrop();
    else if (dir === 'up') this.rotate();
  }

  setViewMode(mode: 'vr' | '2d', event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.viewMode.set(mode);
    setTimeout(() => {
      ensureResponsiveViewportMeta();
      this.draw();
      this.drawOpponentBoard();
      if (mode === 'vr' && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
    }, 20);
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space', ' ', 'Enter'].includes(event.key)) {
      if (event.cancelable) {
        event.preventDefault();
      }
    }
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.moveLeft();
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.moveRight();
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.softDrop();
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        if (!event.repeat) this.rotate();
        break;
      case ' ':
        if (!event.repeat) this.hardDrop();
        break;
      case 'p':
      case 'P':
        if (!event.repeat) this.togglePause();
        break;
    }
  }

  moveLeft(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (this.engine.move(-1, 0)) {
      this.sound.playMove(this.getActivePan());
    }
    this.afterEngineStep();
  }

  moveRight(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (this.engine.move(1, 0)) {
      this.sound.playMove(this.getActivePan());
    }
    this.afterEngineStep();
  }

  softDrop(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    const st = this.engine.getState();
    if (st.paused || st.gameOver) return;
    if (this.engine.softDrop()) {
      this.sound.playSoftDrop(this.getActivePan());
    }
    this.lastTick = performance.now();
    this.afterEngineStep();
  }

  rotate(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (this.engine.rotate()) {
      this.sound.playRotate(this.getActivePan());
    }
    this.afterEngineStep();
  }

  hardDrop(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    const st = this.engine.getState();
    if (st.gameOver || st.paused) return;

    const startY = st.active.y;
    const ghostY = this.engine.getGhostY();
    const pan = this.getActivePan();
    const centerCol = st.active.x + st.active.matrix[0].length / 2 - 0.5;
    const dropColor = st.active.color;

    const dropped = this.engine.hardDrop();
    this.lastTick = performance.now();
    this.sound.playHardDrop(pan);

    if (dropped > 0) {
      const topVrY = ((BOARD_ROWS - 1) / 2 - startY) * VR_CELL;
      const bottomVrY = ((BOARD_ROWS - 1) / 2 - (ghostY + 1)) * VR_CELL;
      const centerX = (centerCol - (BOARD_COLS - 1) / 2) * VR_CELL;
      this.hardDropBeam.set({
        x: Number(centerX.toFixed(3)),
        centerY: Number(((topVrY + bottomVrY) / 2).toFixed(3)),
        height: Number(Math.max(VR_CELL, topVrY - bottomVrY).toFixed(3)),
        bottomY: Number(bottomVrY.toFixed(3)),
        color: dropColor,
      });
      if (this.beamTimeout) clearTimeout(this.beamTimeout);
      this.beamTimeout = setTimeout(() => this.hardDropBeam.set(null), 240);
    }

    this.afterEngineStep();
  }

  togglePause(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.engine.togglePause();
    this.lastTick = performance.now();
    this.syncSignals();
    this.sound.setSceneActive(!this.paused() && !this.gameOver());
  }

  async hostVsRoom(event?: Event): Promise<void> {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.resetVsTracking();
    await this.mp.hostMatch('neon-tetris');
  }

  async joinVsRoom(event?: Event): Promise<void> {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.resetVsTracking();
    const joined = await this.mp.joinMatch(this.roomCodeInput, 'neon-tetris');
    if (joined) {
      this.roomCodeInput = '';
    }
  }

  leaveVsRoom(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.copiedInvite.set(false);
    this.mp.leave();
    this.resetVsTracking();
  }

  copyInviteLink(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    const id = this.mp.roomId();
    if (!id || typeof window === 'undefined') return;
    const url = `${window.location.origin}/play/blocks?room=${encodeURIComponent(id)}&role=guest`;
    void window.navigator?.clipboard?.writeText(url).then(
      () => {
        this.copiedInvite.set(true);
        setTimeout(() => this.copiedInvite.set(false), 2000);
      },
      () => undefined
    );
  }

  requestVsRematch(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.mp.requestRematch();
  }

  private resetVsTracking(): void {
    this.totalGarbageSent = 0;
    this.processedOpponentGarbage = 0;
    this.roundWinRecorded = false;
    this.opponentScore.set(0);
    this.opponentLines.set(0);
    this.opponentLevel.set(1);
    this.opponentGameOver.set(false);
    this.vsResult.set(null);
    this.opponentDanger.set(false);
    this.vrOpponentCubes.set([]);
    this.attackFlash.set(null);
    this.opponentBoardMatrix = [];
  }

  private resetForVsMatch(): void {
    this.resetVsTracking();
    this.engine.reset();
    this.wasGameOver = false;
    this.submitted.set(false);
    this.lastTick = performance.now();
    this.syncSignals();
    this.draw();
    this.drawOpponentBoard();
    this.pushMultiplayerState();
    this.sound.setSceneActive(true);
  }

  private pushMultiplayerState(): void {
    if (!this.mp.role()) return;
    const st = this.engine.getState();
    this.mp.sendState(
      {
        board: serializeBoard(st.board, st.gameOver ? undefined : st.active),
        score: st.score,
        lines: st.lines,
        level: st.level,
        garbageSent: this.totalGarbageSent,
        gameOver: st.gameOver,
      },
      st.score,
      st.gameOver
    );
  }

  private syncOpponentVisuals(): void {
    this.drawOpponentBoard();
    const cubes: VrCube[] = [];
    let danger = false;
    for (let r = 0; r < this.opponentBoardMatrix.length; r++) {
      for (let c = 0; c < this.opponentBoardMatrix[r].length; c++) {
        const color = this.opponentBoardMatrix[r][c];
        if (color) {
          if (r <= 4) danger = true;
          const x = (c - (BOARD_COLS - 1) / 2) * VR_CELL;
          const y = ((BOARD_ROWS - 1) / 2 - r) * VR_CELL;
          cubes.push({
            key: `opp-${r}-${c}`,
            position: `${x.toFixed(3)} ${y.toFixed(3)} 0`,
            color,
            opacity: 1,
            emissive: 0.45,
          });
        }
      }
    }
    this.opponentDanger.set(danger);
    this.vrOpponentCubes.set(cubes);
  }

  private drawOpponentBoard(): void {
    const canvas = this.opponentCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cell = canvas.width / BOARD_COLS;
    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255, 46, 151, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= BOARD_COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cell, 0);
      ctx.lineTo(x * cell, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= BOARD_ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * cell);
      ctx.lineTo(canvas.width, y * cell);
      ctx.stroke();
    }
    for (let r = 0; r < this.opponentBoardMatrix.length; r++) {
      for (let c = 0; c < this.opponentBoardMatrix[r].length; c++) {
        const color = this.opponentBoardMatrix[r][c];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
        }
      }
    }
  }

  private triggerAttackFlash(dir: 'out' | 'in', count: number): void {
    this.attackFlash.set({ dir, count });
    if (this.attackFlashTimer) clearTimeout(this.attackFlashTimer);
    this.attackFlashTimer = setTimeout(() => this.attackFlash.set(null), 1200);
  }

  private recordSeriesWin(outcome: 'win' | 'lose'): void {
    const myRole = this.mp.role();
    if (!myRole || this.roundWinRecorded) return;
    this.roundWinRecorded = true;
    const winnerRole = outcome === 'win' ? myRole : myRole === 'host' ? 'guest' : 'host';
    this.mp.recordRoundWin(winnerRole);
  }

  restart(event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.engine.reset();
    this.wasGameOver = false;
    this.submitted.set(false);
    this.hardDropBeam.set(null);
    this.clearedRowYs.set([]);
    this.vsResult.set(null);
    this.totalGarbageSent = 0;
    this.processedOpponentGarbage = 0;
    this.lastTick = performance.now();
    this.syncSignals();
    this.draw();
    this.pushMultiplayerState();
    this.sound.setSceneActive(true);
  }

  async submitScore(): Promise<void> {
    if (this.score() <= 0) return;
    this.submitting.set(true);
    try {
      const saved = await this.scoreSubmitter.run('neon-tetris', this.score(), this.level());
      if (saved) {
        this.submitted.set(true);
        this.leaderboard.set(await this.leaderboardFinder.run('neon-tetris', 5));
      }
    } finally {
      this.submitting.set(false);
    }
  }

  private loop = (now: number): void => {
    this.rafId = null;
    this.xrRafId = null;
    this.scheduleNextFrame();

    const clockNow = Number.isFinite(now) ? now : performance.now();
    if (this.mp.status() === 'waiting' || this.vsResult() !== null) {
      return;
    }
    if (this.viewMode() === 'vr') {
      this.pollVrControllersSafely(clockNow);
    }
    const interval = this.engine.getDropIntervalMs();
    if (clockNow - this.lastTick >= interval) {
      this.engine.tick();
      this.lastTick = clockNow;
      this.afterEngineStep();
    }
  };

  private pollVrControllersSafely(now: number): void {
    const sceneEl = this.vrScene?.nativeElement;
    const inVr = Boolean(sceneEl?.is?.('vr-mode') || sceneEl?.renderer?.xr?.isPresenting);
    if (!sceneEl || !inVr) {
      this.vrRotateStickHeld = false;
      this.vrPrevButtons.clear();
      return;
    }

    const session = sceneEl.renderer?.xr?.getSession?.();
    if (!session?.inputSources) return;

    let stickX = 0;
    let stickY = 0;
    const hasDeckHit = Boolean(
      this.vrLaserRight?.nativeElement.components?.raycaster?.intersections?.length ||
        this.vrLaserLeft?.nativeElement.components?.raycaster?.intersections?.length
    );

    for (const source of session.inputSources) {
      const gp = source.gamepad;
      if (!gp) continue;

      const stick = readXrThumbstick(gp.axes);
      if (Math.abs(stick.x) > Math.abs(stickX)) stickX = stick.x;
      if (Math.abs(stick.y) > Math.abs(stickY)) stickY = stick.y;

      const handKey = source.handedness || 'xr';
      const prev = this.vrPrevButtons.get(handKey) ?? [];
      const btns = gp.buttons ?? [];
      const justPressed = (idx: number): boolean => Boolean(btns[idx]?.pressed && !prev[idx]);

      if (justPressed(3)) {
        if (this.gameOver()) this.restart();
        else this.togglePause();
      } else if (justPressed(4) || (justPressed(0) && !hasDeckHit)) {
        if (this.gameOver()) this.restart();
        else this.rotate();
      } else if (justPressed(5) || justPressed(1)) {
        this.hardDrop();
      }

      this.vrPrevButtons.set(handKey, btns.map((b) => Boolean(b.pressed)));
    }

    if (stickX < -0.35 && now - this.lastVrMoveAt >= 140) {
      this.lastVrMoveAt = now;
      this.moveLeft();
    } else if (stickX > 0.35 && now - this.lastVrMoveAt >= 140) {
      this.lastVrMoveAt = now;
      this.moveRight();
    }

    if (stickY > 0.42 && now - this.lastVrSoftDropAt >= 85) {
      this.lastVrSoftDropAt = now;
      this.softDrop();
    }

    if (stickY < -0.55) {
      if (!this.vrRotateStickHeld) {
        this.vrRotateStickHeld = true;
        this.rotate();
      }
    } else {
      this.vrRotateStickHeld = false;
    }
  }

  private afterEngineStep(): void {
    const cleared = this.engine.consumeClearedRows();
    if (cleared.length > 0) {
      const sent = calculateGarbageToSend(cleared.length);
      this.totalGarbageSent += sent;
      if (sent > 0 && this.mp.status() !== 'idle') {
        this.triggerAttackFlash('out', sent);
      }
      this.sound.playLineClear(cleared.length);
      const vrYs = cleared.map((row) => Number((((BOARD_ROWS - 1) / 2 - row) * VR_CELL).toFixed(3)));
      const avgY = vrYs.reduce((sum, y) => sum + y, 0) / vrYs.length;
      const palette = ['#00f5d4', '#ff2e97', '#ffb703', '#9b5de5'];
      const labels = ['', 'LINE CLEAR!', 'DOUBLE x2!', 'TRIPLE x3!', 'QUAD x4!!'];
      const countIdx = Math.min(4, cleared.length);
      const shards: LineClearShard[] = [];
      const totalShards = Math.min(24, cleared.length * 10);

      for (let i = 0; i < totalShards; i++) {
        const baseY = vrYs[i % vrYs.length];
        const startX = (((i % 10) - 4.5) * VR_CELL).toFixed(3);
        const angle = (i / totalShards) * Math.PI * 2;
        const spreadX = (Math.cos(angle) * (1.1 + (i % 3) * 0.45)).toFixed(3);
        const spreadY = (baseY + Math.sin(angle) * (0.65 + (i % 4) * 0.25)).toFixed(3);
        const spreadZ = (0.35 + (i % 5) * 0.28).toFixed(3);
        shards.push({
          startPos: `${startX} ${baseY} 0.14`,
          endPos: `${spreadX} ${spreadY} ${spreadZ}`,
          endRot: `${180 + i * 45} ${240 + i * 30} ${360}`,
          color: palette[i % palette.length],
        });
      }

      this.clearedRowYs.set(vrYs);
      this.lineClearShards.set(shards);
      this.lineClearBanner.set({
        y: Number(avgY.toFixed(3)),
        label: labels[countIdx] ?? 'LINE CLEAR!',
        color: palette[countIdx - 1] ?? '#00f5d4',
      });
      if (this.clearTimeout) clearTimeout(this.clearTimeout);
      this.clearTimeout = setTimeout(() => {
        this.clearedRowYs.set([]);
        this.lineClearShards.set([]);
        this.lineClearBanner.set(null);
      }, 780);
    }

    this.syncSignals();
    this.draw();

    if (this.gameOver() && !this.wasGameOver) {
      this.wasGameOver = true;
      if (this.mp.status() === 'connected' && this.vsResult() === null) {
        this.vsResult.set('lose');
        this.recordSeriesWin('lose');
      }
      this.sound.playGameOver();
      this.sound.setSceneActive(false);
    }
    this.pushMultiplayerState();
  }

  private getActivePan(): number {
    const st = this.engine.getState();
    const centerCol = st.active.x + st.active.matrix[0].length / 2;
    return (centerCol - BOARD_COLS / 2) / (BOARD_COLS / 2);
  }

  private syncSignals(): void {
    const st = this.engine.getState();
    this.score.set(st.score);
    this.lines.set(st.lines);
    this.level.set(st.level);
    this.nextPieceType.set(st.nextType);
    this.gameOver.set(st.gameOver);
    this.paused.set(st.paused);

    const boardCubes: VrCube[] = [];
    const ghostCubes: VrCube[] = [];
    const toPos = (col: number, row: number, z = 0): string => {
      const x = (col - (BOARD_COLS - 1) / 2) * VR_CELL;
      const y = ((BOARD_ROWS - 1) / 2 - row) * VR_CELL;
      return `${x.toFixed(3)} ${y.toFixed(3)} ${z}`;
    };

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const color = st.board[r][c];
        if (color) {
          boardCubes.push({
            key: `b-${r}-${c}`,
            position: toPos(c, r, 0),
            color,
            opacity: 1,
            emissive: 0.45,
          });
        }
      }
    }

    const ghostY = this.engine.getGhostY();
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          ghostCubes.push({
            key: `g-${r}-${c}`,
            position: toPos(st.active.x + c, ghostY + r, -0.05),
            color: st.active.color,
            opacity: 0.35,
            emissive: 0.25,
            wireframe: true,
          });
        }
      }
    }

    this.vrBoardCubes.set(boardCubes);
    this.vrGhostCubes.set(ghostCubes);

    let minCol = Number.POSITIVE_INFINITY;
    let maxCol = -1;
    let minRow = Number.POSITIVE_INFINITY;
    let maxRow = -1;
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          minCol = Math.min(minCol, c);
          maxCol = Math.max(maxCol, c);
          minRow = Math.min(minRow, r);
          maxRow = Math.max(maxRow, r);
        }
      }
    }
    const rowY = (row: number): number => ((BOARD_ROWS - 1) / 2 - row) * VR_CELL;
    const beamTop = rowY(st.active.y + maxRow) - VR_CELL / 2;
    const beamBottom = rowY(ghostY + minRow) + VR_CELL / 2;
    const beamHeight = beamTop - beamBottom;
    const beamX = (st.active.x + (minCol + maxCol) / 2 - (BOARD_COLS - 1) / 2) * VR_CELL;
    this.vrGuideBeam.set({
      visible: !st.gameOver && maxRow >= 0 && beamHeight > 0.01,
      x: Number(beamX.toFixed(3)),
      centerY: Number(((beamTop + beamBottom) / 2).toFixed(3)),
      height: Number(Math.max(0.01, beamHeight).toFixed(3)),
      color: st.active.color,
    });
    this.vrActiveModel.set(
      st.gameOver ? null : buildActivePieceModel(st.active, VR_CELL, BOARD_COLS, BOARD_ROWS, 0.08)
    );
    this.vrNextModel.set(buildNextPieceModel(st.nextType, 0.185));
  }

  private draw(): void {
    const st = this.engine.getState();
    this.drawNextPiece(st.nextType);

    const canvas = this.boardCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, this.boardWidth, this.boardHeight);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= BOARD_COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL_SIZE, 0);
      ctx.lineTo(x * CELL_SIZE, this.boardHeight);
      ctx.stroke();
    }
    for (let y = 0; y <= BOARD_ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL_SIZE);
      ctx.lineTo(this.boardWidth, y * CELL_SIZE);
      ctx.stroke();
    }

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const color = st.board[r][c];
        if (color) this.drawCell(ctx, c, r, color, 1);
      }
    }

    const ghostY = this.engine.getGhostY();
    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          this.drawCell(ctx, st.active.x + c, ghostY + r, st.active.color, 0.2);
        }
      }
    }

    for (let r = 0; r < st.active.matrix.length; r++) {
      for (let c = 0; c < st.active.matrix[r].length; c++) {
        if (st.active.matrix[r][c]) {
          this.drawCell(ctx, st.active.x + c, st.active.y + r, st.active.color, 1);
        }
      }
    }
  }

  private drawCell(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    color: string,
    alpha: number
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = alpha === 1 ? 8 : 0;
    ctx.fillRect(col * CELL_SIZE + 2, row * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    ctx.restore();
  }

  private drawNextPiece(type: keyof typeof PIECE_COLORS): void {
    const canvas = this.nextCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const preview = createPiece(type);
    const size = 20;
    const offsetX = (canvas.width - preview.matrix[0].length * size) / 2;
    const offsetY = (canvas.height - preview.matrix.length * size) / 2;

    ctx.fillStyle = preview.color;
    for (let r = 0; r < preview.matrix.length; r++) {
      for (let c = 0; c < preview.matrix[r].length; c++) {
        if (preview.matrix[r][c]) {
          ctx.fillRect(offsetX + c * size + 2, offsetY + r * size + 2, size - 4, size - 4);
        }
      }
    }
  }
}
