/** THREE comes from the A-Frame global, without types. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Three = any;

const STREAKS = 260;
const LENGTH = 120;
const WARP_S = 3.4;

/** Jump between sectors: light streaks rush past the platform and a flash hides the sky swap. */
export class AblastWarpFx {
  private readonly lines: Three;
  private readonly shell: Three;
  private readonly group: Three;
  private t = WARP_S;
  private swap: (() => void) | null = null;

  constructor(T: Three, readonly scene: Three, private readonly reducedMotion: boolean) {
    const pos = new Float32Array(STREAKS * 6);
    for (let i = 0; i < STREAKS; i++) {
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * (9 + Math.random() * 26);
      const y = Math.sin(a) * (9 + Math.random() * 26);
      const z = -Math.random() * LENGTH;
      pos.set([x, y, z, x, y, z - 7 - Math.random() * 12], i * 6);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(pos, 3));
    const common = { transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false };
    this.lines = new T.LineSegments(geometry, new T.LineBasicMaterial({ ...common, blending: T.AdditiveBlending }));
    this.lines.frustumCulled = false;
    this.shell = new T.Mesh(new T.SphereGeometry(90, 24, 16), new T.MeshBasicMaterial({ ...common, side: T.BackSide }));
    this.group = new T.Group();
    this.group.add(this.shell, this.lines);
    this.group.visible = false;
    scene.add(this.group);
  }

  start(color: string, swap: () => void): void {
    this.finishSwap();
    this.t = 0;
    this.swap = swap;
    this.lines.material.color.set(color);
    this.shell.material.color.set(color).multiplyScalar(0.45);
    this.group.visible = true;
  }

  update(dt: number): void {
    if (this.t >= WARP_S) return;
    this.t += dt;
    const k = Math.min(1, this.t / WARP_S);
    const envelope = Math.sin(Math.PI * k);
    this.shell.material.opacity = Math.max(0, 1 - Math.abs(k - 0.5) / 0.22);
    this.lines.material.opacity = this.reducedMotion ? 0 : envelope;
    // Streaks start at z <= 0 and slide towards and past the player.
    this.lines.position.z = -30 + k * k * 110;
    if (k >= 0.5) this.finishSwap();
    if (k >= 1) this.group.visible = false;
  }

  cancel(): void {
    this.t = WARP_S;
    this.swap = null;
    this.group.visible = false;
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const o of [this.lines, this.shell]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }

  private finishSwap(): void {
    this.swap?.();
    this.swap = null;
  }
}
