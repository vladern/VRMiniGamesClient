/** Seconds an enemy takes to grow to its full size when it appears. */
export const ENTER_S = 0.5;
/** Seconds the guns and petals take to settle after a volley. */
export const RECOIL_S = 0.3;
/** How far a gun slides back, in model units (the model is one unit long). */
export const RECOIL_SLIDE = 0.035;

/** Petals of the Bloom: shut when it arrives, half shut just before it fires, thrown open by the shot. */
export const PETAL_SHUT_RAD = 1.1;
export const PETAL_AIM_RAD = 0.55;
export const PETAL_KICK_RAD = -0.3;

/** Spin of the Hive's ring, in radians per second. */
export const RING_SPEED = 0.5;
export const RING_RAGE_SPEED = 1.3;
export const RING_WARNING_SPEED = 3.5;

/** Spin of the player's rotors and guns, in radians per second. */
export const ROTOR_SPEED = 22;
export const GUN_SPEED = 16;
export const OVERDRIVE_SPIN = 2.2;
/** How much the ship leans for each metre per second of the hand, and its limit. */
export const LEAN_PER_SPEED = 0.35;
export const MAX_LEAN_RAD = 0.5;
export const JOLT_S = 0.4;
export const MUZZLE_FLASH_S = 0.045;

/** Seconds a destroyed enemy takes to fall apart. */
export const WRECK_S = 0.7;
export const BOSS_WRECK_S = 1.8;
