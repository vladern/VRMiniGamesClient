import type { ThreeObject } from './three.types';

/* The parts of A-Frame, three.js and WebXR the games use. They load from a global script without types. */

export interface XrGamepad {
  axes?: readonly number[];
  buttons?: readonly { pressed: boolean; value?: number }[];
  hapticActuators?: readonly { pulse?: (intensity: number, durationMs: number) => unknown }[];
}

export interface XrInputSource {
  handedness?: string;
  gamepad?: XrGamepad;
  gripSpace?: unknown;
  targetRaySpace?: unknown;
}

export interface XrFrame {
  getPose?: (
    space: unknown,
    baseSpace: unknown
  ) => { transform: { position: { x: number; y: number; z: number }; matrix?: Float32Array } } | null | undefined;
}

export interface XrSession {
  inputSources?: Iterable<XrInputSource>;
  requestAnimationFrame?: (callback: (time: number, frame?: XrFrame) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
  set: (x: number, y: number, z: number) => void;
}

export interface AframeObject3D {
  position: Vector3;
  rotation: Vector3;
  scale: Vector3;
  visible: boolean;
  lookAt: (x: number, y: number, z: number) => void;
  traverse: (visit: (node: ThreeObject) => void) => void;
  updateWorldMatrix: (updateParents: boolean, updateChildren: boolean) => void;
  getWorldPosition: (target: ThreeObject) => ThreeObject;
  getWorldQuaternion: (target: ThreeObject) => ThreeObject;
  worldToLocal: (point: ThreeObject) => ThreeObject;
}

export interface AframeEntity extends HTMLElement {
  object3D?: AframeObject3D;
  getObject3D?: (name: string) => ThreeObject;
  components?: Record<string, unknown>;
}

export interface AframeScene extends HTMLElement {
  is?: (state: string) => boolean;
  canvas?: HTMLCanvasElement;
  hasLoaded?: boolean;
  enterVR?: () => Promise<unknown>;
  exitVR?: () => Promise<unknown>;
  /** The three.js camera that draws the scene. */
  camera?: ThreeObject;
  renderer?: {
    forceContextLoss?: () => void;
    xr?: {
      isPresenting?: boolean;
      getSession?: () => XrSession | null;
      getReferenceSpace?: () => unknown;
    };
  };
}
