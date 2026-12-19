import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ensureArcadeModelTintComponent } from '../../../../../shared/aframe/aframe-model-tint.helper';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { ScoreSubmitter } from '../../../../../../shared/application/scores/score-submitter';
import { MatchSession } from '../../../../../../shared/application/match/match-session';
import { SOUND_PLAYER } from '../../../../../../shared/di/sound-player.token';
import { readXrThumbstick } from '../../../../../../shared/utils/vr-controller.helper';
import { RoomSocialPanelComponent } from '../../../../../shared/room-social-panel/room-social-panel.component';
import {
  type GameboyDirection,
  GameboyShellComponent,
} from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { TetrisEngine } from '../../domain/tetris.engine';
import { buildActivePieceModel, buildNextPieceModel } from '../scene/tetris-vr-model.helper';
import type { VrPieceTransform } from '../scene/tetris-vr-model.types';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';
import { BOARD_COLS, BOARD_ROWS, PIECE_COLORS } from '../../domain/tetris.constants';
import { TETRIS_GLB_ASSETS } from '../scene/tetris-vr-model.constants';
import { createPiece } from '../../domain/tetris-piece';
import { calculateGarbageToSend } from '../../domain/tetris-board';
import { deserializeBoard, serializeBoard } from '../../domain/tetris-board-codec';
import { prefersHandheldLayout } from '../../../../../shared/gameboy-shell/prefers-handheld-layout';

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
  templateUrl: './tetris-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tetris-page.component.scss',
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
