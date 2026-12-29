import { SCREEN } from '../scene/screen-shape';
import type { SyntheticHint, VideoLayerMode } from './synthetic-stereo-layer.types';

/** The video as a headset layer, asking the browser (Quest 158 or later) to give it depth by itself. */
export class SyntheticStereoLayer {
  /** Whether the browser looked at the option at all. Older versions ignore it and show plain 2D. */
  understood = false;
  private readonly binding: XRMediaBinding;
  private layer: XRCompositionLayer | null = null;

  constructor(
    private readonly session: XRSession,
    private readonly space: XRReferenceSpace,
    private readonly room: XRLayer,
    private readonly video: HTMLVideoElement,
    private readonly aspect: number,
  ) {
    this.binding = new XRMediaBinding(session);
  }

  /** Puts the video over the room, so it doesn't depend on the transparency of the room's layer. */
  show(mode: VideoLayerMode): void {
    const previous = this.layer;
    this.layer = null;
    try {
      this.layer = this.create(mode);
    } finally {
      // Without a new layer the old one goes too, so nobody takes it for the one that failed.
      void this.session.updateRenderState({ layers: this.layer ? [this.room, this.layer] : [this.room] });
      previous?.destroy();
    }
  }

  private create({ shape, stereo }: VideoLayerMode): XRCompositionLayer {
    const hint: SyntheticHint = {};
    if (stereo) {
      Object.defineProperty(hint, 'allowSyntheticStereo', {
        enumerable: true,
        get: () => (this.understood = true),
      });
    }
    const { width, radius, distance, centerY } = SCREEN;
    const at = (z: number): XRRigidTransform => new XRRigidTransform({ x: 0, y: centerY, z });
    const common = Object.assign(hint, { space: this.space, layout: 'mono' as const });
    if (shape === 'cylinder') {
      return this.binding.createCylinderLayer(this.video, Object.assign(common, { transform: at(radius - distance), radius, centralAngle: width / radius, aspectRatio: this.aspect }));
    }
    // A quad layer takes half of its size, unlike a mesh.
    return this.binding.createQuadLayer(this.video, Object.assign(common, { transform: at(-distance), width: width / 2, height: width / this.aspect / 2 }));
  }
}
