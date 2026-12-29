export type SyntheticHint = { allowSyntheticStereo?: boolean };

export interface VideoLayerMode {
  name: string;
  shape: 'quad' | 'cylinder';
  /** Whether to ask the browser to give depth to the video. */
  stereo: boolean;
  /** Lighting the room means reading the video while the headset shows it, which may not work everywhere. */
  lightsRoom: boolean;
}
