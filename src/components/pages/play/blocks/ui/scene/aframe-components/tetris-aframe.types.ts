/* The parts of A-Frame and three.js the block materials use. */

export interface PaintableMaterial {
  color?: { set: (value: string) => void };
  emissive?: { set: (value: string) => void };
  emissiveIntensity?: number;
  emissiveMap?: unknown;
  map?: unknown;
  roughness?: number;
  metalness?: number;
  needsUpdate?: boolean;
}

interface Geometry {
  boundingBox: { min: { y: number }; max: { y: number } } | null;
  computeBoundingBox: () => void;
}

export interface MeshNode {
  isMesh?: boolean;
  geometry?: Geometry;
  material?: unknown;
  traverse: (cb: (node: MeshNode) => void) => void;
}

export interface RepeatingTexture {
  wrapS: number;
  wrapT: number;
  repeat: { set: (x: number, y: number) => void };
}

export interface ThreeApi {
  Color: new (color: string) => unknown;
  ShaderMaterial: new (params: Record<string, unknown>) => unknown;
  MeshStandardMaterial: new (params: Record<string, unknown>) => unknown;
  CanvasTexture: new (canvas: HTMLCanvasElement) => RepeatingTexture;
  RepeatWrapping: number;
  DoubleSide: number;
  AdditiveBlending: number;
}

export interface AframeApi {
  THREE?: ThreeApi;
  components: Record<string, unknown>;
  registerComponent: (name: string, definition: Record<string, unknown>) => void;
}

/** An A-Frame component that repaints every mesh of its entity. */
export interface MaterialComponent<Data> {
  name: string;
  schema: { [K in keyof Data]: { type: string; default: Data[K] } };
  paint: (mesh: MeshNode, data: Data, three: ThreeApi) => void;
}

export interface MaterialComponentContext<Data> {
  el: HTMLElement & { getObject3D: (type: string) => MeshNode | undefined };
  data: Data;
  repaint: () => void;
}
