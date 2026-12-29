/** Voices that fit in a connection: everybody but who listens. */
export const VOICE_SLOTS = 3;

/** In which place of their connection with the host somebody hears each of the others. The host is 0, and always comes first. */
export function voiceSlot(speaker: number, listener: number): number {
  return speaker < listener ? speaker : speaker - 1;
}
