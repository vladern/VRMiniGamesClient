import { SCREEN } from '../scene/screen-shape';
import type { SyntheticInit, ToggleableLayer } from './synthetic-stereo-layer.types';

/** The video as a headset layer, asking the browser (Quest 158 or later) to give it depth by itself. */
export class SyntheticStereoLayer {
  readonly layer: ToggleableLayer;
  /** Whether the browser looked at the option at all. Older versions ignore it and show plain 2D. */
  readonly understood: boolean;

  constructor(session: XRSession, space: XRReferenceSpace, video: HTMLVideoElement, aspect: number) {
    let asked = false;
    const options: SyntheticInit = {
      space,
      layout: 'mono',
      transform: new XRRigidTransform({ x: 0, y: SCREEN.centerY, z: SCREEN.radius - SCREEN.distance }),
      radius: SCREEN.radius,
      centralAngle: SCREEN.width / SCREEN.radius,
      aspectRatio: aspect,
      get allowSyntheticStereo() {
        asked = true;
        return true;
      },
    };
    this.layer = new XRMediaBinding(session).createCylinderLayer(video, options) as ToggleableLayer;
    this.understood = asked;
  }

  /** Puts the video behind the room, which has a hole where the screen is. */
  attach(session: XRSession, room: XRLayer): void {
    void session.updateRenderState({ layers: [this.layer, room] });
  }

  setRelief(enabled: boolean): void {
    this.layer.forceMonoPresentation = !enabled;
  }
}
