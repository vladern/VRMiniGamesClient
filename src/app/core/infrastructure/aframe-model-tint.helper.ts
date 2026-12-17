export interface ModelTintConfig {
  color: string;
  emissive?: string;
  intensity: number;
  opacity: number;
  metalness: number;
  roughness: number;
  wireframe?: boolean;
}

interface ThreeMeshNode {
  isMesh?: boolean;
  material?: unknown;
  castShadow?: boolean;
  receiveShadow?: boolean;
  frustumCulled?: boolean;
}

interface ThreeObjectLike {
  traverse(cb: (node: ThreeMeshNode) => void): void;
}

interface ThreeNamespace {
  MeshStandardMaterial: new (params: Record<string, unknown>) => unknown;
}

interface AFrameElLike {
  addEventListener(event: string, listener: () => void): void;
  getObject3D(type: string): ThreeObjectLike | null;
}

interface AFrameComponentCtx {
  el: AFrameElLike;
  data: ModelTintConfig;
  lastKey?: string;
  lastMesh?: ThreeObjectLike | null;
  applyTint?: () => void;
}

interface AFrameNamespace {
  components: Record<string, unknown>;
  registerComponent(name: string, definition: Record<string, unknown>): void;
}

const MAX_CACHE_SIZE = 128;
const materialCache = new Map<string, unknown>();

export function buildTintCacheKey(data: ModelTintConfig): string {
  const emissive = data.emissive || data.color;
  return [
    data.color,
    emissive,
    data.intensity.toFixed(2),
    data.opacity.toFixed(2),
    data.metalness.toFixed(2),
    data.roughness.toFixed(2),
    data.wireframe ? '1' : '0',
  ].join('|');
}

export function ensureArcadeModelTintComponent(): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { AFRAME?: AFrameNamespace; THREE?: ThreeNamespace };
  const AFRAME = win.AFRAME;
  const THREE = win.THREE;
  if (!AFRAME || !THREE) return;
  if (AFRAME.components['vrmg-model-tint']) return;

  AFRAME.registerComponent('vrmg-model-tint', {
    schema: {
      color: { type: 'color', default: '#00f5d4' },
      emissive: { type: 'color', default: '' },
      intensity: { type: 'number', default: 0.75 },
      opacity: { type: 'number', default: 1 },
      metalness: { type: 'number', default: 0.55 },
      roughness: { type: 'number', default: 0.32 },
      wireframe: { type: 'boolean', default: false },
    },
    init(this: AFrameComponentCtx) {
      this.applyTint = () => {
        const mesh = this.el.getObject3D('mesh');
        if (!mesh) return;

        const config: ModelTintConfig = {
          color: this.data.color,
          emissive: this.data.emissive || this.data.color,
          intensity: this.data.intensity,
          opacity: this.data.opacity,
          metalness: this.data.metalness,
          roughness: this.data.roughness,
          wireframe: Boolean(this.data.wireframe),
        };
        const key = buildTintCacheKey(config);
        if (this.lastKey === key && this.lastMesh === mesh) return;

        let material = materialCache.get(key);
        if (!material) {
          if (materialCache.size >= MAX_CACHE_SIZE) {
            const oldestKey = materialCache.keys().next().value;
            if (oldestKey !== undefined) materialCache.delete(oldestKey);
          }
          material = new THREE.MeshStandardMaterial({
            color: config.color,
            emissive: config.emissive,
            emissiveIntensity: config.intensity,
            metalness: config.metalness,
            roughness: config.roughness,
            transparent: config.opacity < 0.99,
            opacity: config.opacity,
            wireframe: Boolean(config.wireframe),
          });
          materialCache.set(key, material);
        }

        this.lastKey = key;
        this.lastMesh = mesh;
        mesh.traverse((node) => {
          if (node.isMesh) {
            node.material = material;
            node.castShadow = false;
            node.receiveShadow = false;
            node.frustumCulled = true;
          }
        });
      };

      this.el.addEventListener('model-loaded', () => this.applyTint?.());
      this.applyTint();
    },
    update(this: AFrameComponentCtx) {
      this.applyTint?.();
    },
  });
}
