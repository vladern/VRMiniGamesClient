export interface Deck {
  out: GainNode;
  intense: GainNode;
  sources: AudioBufferSourceNode[];
}

export interface LayeredMusicOptions {
  /** From 0 to 1. */
  volume?: number;
  /** Plays through the context of somebody else, who wakes it up and closes it. Null until it is ready. */
  context?: () => AudioContext | null;
}

export interface MissedLoad {
  times: number;
  atMs: number;
}
