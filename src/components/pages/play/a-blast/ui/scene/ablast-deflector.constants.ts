/** Lens of the emitter of shield-grip.glb, in hand space: 0.135 m ahead of the grip and 0.03 m under the barrel line. */
export const EMITTER = { x: 0, y: -0.119, z: -0.004 } as const;

/** Size of the disc and how far ahead it is: of the emitter in a headset, of the camera on a flat screen. */
export const DEFLECTOR_GRIP = {
  hand: { radius: 0.42, ahead: 0.03 },
  desktop: { radius: 0.5, ahead: 1.15 },
} as const;
