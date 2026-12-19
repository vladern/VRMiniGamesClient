/* The parts of A-Frame, three.js and WebXR the games use. They load from a global script without types. */

export interface XrGamepad {
  axes?: readonly number[];
  buttons?: readonly { pressed: boolean }[];
  hapticActuators?: readonly { pulse?: (intensity: number, durationMs: number) => unknown }[];
}

export interface XrInputSource {
  handedness?: string;
  gamepad?: XrGamepad;
  gripSpace?: unknown;
}

export interface XrFrame {
  getPose?: (
    space: unknown,
    baseSpace: unknown
  ) => { transform: { position: { x: number; y: number; z: number } } } | null | undefined;
}

export interface XrSession {
  inputSources?: Iterable<XrInputSource>;
  requestAnimationFrame?: (callback: (time: number, frame?: XrFrame) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

export interface AframeLaser extends HTMLElement {
  components?: { raycaster?: { intersections?: unknown[] } };
}

export interface AframeScene extends HTMLElement {
  is?: (state: string) => boolean;
  canvas?: HTMLCanvasElement;
  renderer?: {
    xr?: {
      isPresenting?: boolean;
      getSession?: () => XrSession | null;
      getReferenceSpace?: () => unknown;
    };
  };
}
