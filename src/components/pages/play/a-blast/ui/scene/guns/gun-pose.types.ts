/** What the pieces of a gun and the fingers that hold it do in one frame. From 0 (at rest) to 1, unless it says otherwise. */
export interface GunPose {
  /** How far the finger pulls the trigger. */
  trigger: number;
  /** How far the slide has gone back. */
  slide: number;
  /** The mouth of the spread gun and the rails of the rail gun, wide open after a shot. */
  open: number;
  /** Turn of the barrels of the rapid gun, in radians. */
  spinRad: number;
  /** Turn of the drum of the spread gun, in radians. */
  drumRad: number;
  /** Extra light after a shot. */
  glow: number;
  /** Turn around the trigger finger when the weapon changes, in radians: a full circle ends where it began. */
  twirlRad: number;
  /** How open the fingers are, other than the one on the trigger. */
  release: number;
  /** A wave that runs through the fingers from time to time. */
  regrip: number;
  /** The kick of the last shot, which the wrist takes. */
  kick: number;
  /** The handle of the deflector instead of the gun: 0 is the gun, 1 the raised deflector. */
  shield: number;
}
