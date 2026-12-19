export interface ModelTintConfig {
  color: string;
  emissive?: string;
  intensity: number;
  opacity: number;
  metalness: number;
  roughness: number;
  wireframe?: boolean;
}

export interface ThreeMeshNode {
  isMesh?: boolean;
  material?: unknown;
  castShadow?: boolean;
  receiveShadow?: boolean;
  frustumCulled?: boolean;
}

export interface ThreeObjectLike {
  traverse(cb: (node: ThreeMeshNode) => void): void;
}

export interface ThreeNamespace {
  MeshStandardMaterial: new (params: Record<string, unknown>) => unknown;
}

export interface AFrameElLike {
  addEventListener(event: string, listener: () => void): void;
  getObject3D(type: string): ThreeObjectLike | null;
}

export interface AFrameComponentCtx {
  el: AFrameElLike;
  data: ModelTintConfig;
  lastKey?: string;
  lastMesh?: ThreeObjectLike | null;
  applyTint?: () => void;
}

export interface AFrameNamespace {
  components: Record<string, unknown>;
  registerComponent(name: string, definition: Record<string, unknown>): void;
}
