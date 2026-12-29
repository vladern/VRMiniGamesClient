/** Finds out the address each side has on the internet. Nothing of the film goes through it. */
export const ICE: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
export const ICE_TIMEOUT_MS = 1500;

/** Every browser takes messages of this size. */
export const PIECE_BYTES = 64_000;

/** More than this waiting to leave only takes memory; with less than the second, it is time to send more. */
export const FULL_BYTES = 2 << 20;
export const LOW_BYTES = 512 << 10;
