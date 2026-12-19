import type { AblastTrack } from '../ui/scene/ablast-sectors';

const VOLUME = 0.42;
const FADE_S = 1.2;

interface Deck {
  out: GainNode;
  intense: GainNode;
  sources: AudioBufferSourceNode[];
}

/**
 * Plays each track as two loops locked to the same clock: a base layer that always sounds and an
 * intense one whose volume follows the fight. Changing track crossfades.
 */
export class AblastMusicPlayer {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<AblastTrack, Promise<AudioBuffer[]>>();
  private deck: Deck | null = null;
  private wanted: AblastTrack | null = null;
  private level = 0;

  /** Starts (or crossfades to) a track and preloads the next one. Call it from a user gesture the first time. */
  play(track: AblastTrack, next?: AblastTrack): void {
    if (this.wanted === track) return;
    const ctx = this.context();
    if (!ctx) return;
    this.wanted = track;
    void ctx.resume();
    // Decoded audio is big (tens of MB per track): keep only what sounds now and what comes next.
    for (const t of [...this.buffers.keys()]) if (t !== track && t !== next) this.buffers.delete(t);
    this.load(ctx, track)
      .then((buffers) => {
        if (this.wanted !== track) return;
        this.fadeOut(FADE_S);
        this.deck = this.startDeck(ctx, buffers);
        if (next) this.load(ctx, next).catch(() => undefined);
      })
      .catch(() => {
        // A missing or undecodable track leaves the game without music, nothing else.
        if (this.wanted === track) this.wanted = null;
      });
  }

  /** 0..1; changes glide, faster when the fight heats up than when it cools down. */
  setIntensity(v: number): void {
    if (Math.abs(v - this.level) < 0.04) return;
    const rising = v > this.level;
    this.level = v;
    if (this.deck && this.ctx) this.deck.intense.gain.setTargetAtTime(v, this.ctx.currentTime, rising ? 0.5 : 1.6);
  }

  stop(fade = 0.5): void {
    this.wanted = null;
    this.fadeOut(fade);
  }

  dispose(): void {
    this.stop(0.05);
    this.buffers.clear();
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) setTimeout(() => void ctx.close().catch(() => undefined), 200);
  }

  private context(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== 'undefined') this.ctx = new AudioContext();
    return this.ctx;
  }

  private load(ctx: AudioContext, track: AblastTrack): Promise<AudioBuffer[]> {
    const cached = this.buffers.get(track);
    if (cached) return cached;
    const p = Promise.all(
      ['base', 'intense'].map(async (layer) => {
        const res = await fetch(`/ablast/music/${track}-${layer}.ogg`);
        if (!res.ok) throw new Error(`music ${track}-${layer}: ${res.status}`);
        return ctx.decodeAudioData(await res.arrayBuffer());
      })
    );
    this.buffers.set(track, p);
    p.catch(() => this.buffers.delete(track));
    return p;
  }

  private startDeck(ctx: AudioContext, buffers: AudioBuffer[]): Deck {
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(VOLUME, now + 0.4);
    out.connect(ctx.destination);
    const intense = ctx.createGain();
    intense.gain.value = this.level;
    intense.connect(out);
    const sources = buffers.map((buffer, i) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(i === 0 ? out : intense);
      src.start(now + 0.05);
      return src;
    });
    return { out, intense, sources };
  }

  private fadeOut(seconds: number): void {
    const deck = this.deck;
    this.deck = null;
    if (!deck || !this.ctx) return;
    const now = this.ctx.currentTime;
    deck.out.gain.cancelScheduledValues(now);
    deck.out.gain.setValueAtTime(deck.out.gain.value, now);
    deck.out.gain.linearRampToValueAtTime(0, now + seconds);
    for (const src of deck.sources) src.stop(now + seconds + 0.05);
  }
}
