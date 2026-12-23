import type { LayeredMusic } from '../../domain/ports/layered-music.port';
import type { Deck, LayeredMusicOptions, MissedLoad } from './layered-music.types';

const VOLUME = 0.42;
const FADE_S = 1.2;
/** A track that fails to load is asked for again, a few times, with a pause between. */
const RETRY = { times: 4, afterMs: 3000 };

/**
 * Plays each track as two loops locked to the same clock: a base layer that always sounds and an
 * intense one whose volume follows the fight. Changing track crossfades.
 */
export class LayeredMusicPlayer<Track extends string> implements LayeredMusic<Track> {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<Track, Promise<AudioBuffer[]>>();
  private deck: Deck | null = null;
  private wanted: Track | null = null;
  private analyser: AnalyserNode | null = null;
  private spectrum = new Uint8Array(0);
  private level = 0;
  private readonly missed = new Map<Track, MissedLoad>();

  /** `folder` holds `<track>-base.ogg` and `<track>-intense.ogg` for each track. */
  constructor(
    private readonly folder: string,
    private readonly options: LayeredMusicOptions = {}
  ) {}

  play(track: Track, next?: Track): void {
    if (this.wanted === track || this.isResting(track)) return;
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
        this.missed.set(track, { times: (this.missed.get(track)?.times ?? 0) + 1, atMs: performance.now() });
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

  levels(count: number): readonly number[] | null {
    if (!this.deck || !this.analyser) return null;
    this.analyser.getByteFrequencyData(this.spectrum);
    const { length } = this.spectrum;
    // Each band is wider than the one before, as the ear hears them.
    const edge = (i: number) => Math.floor(length ** (i / count));
    return Array.from({ length: count }, (_, i) => {
      const from = edge(i) + i / 2;
      const band = this.spectrum.subarray(Math.floor(from), Math.max(Math.floor(from) + 1, edge(i + 1)));
      return Math.max(0, ...band) / 255;
    });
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
    this.analyser = null;
    if (ctx && !this.options.context) setTimeout(() => void ctx.close().catch(() => undefined), 200);
  }

  private isResting(track: Track): boolean {
    const missed = this.missed.get(track);
    return missed !== undefined && (missed.times >= RETRY.times || performance.now() - missed.atMs < RETRY.afterMs);
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    this.ctx = this.options.context ? this.options.context() : typeof AudioContext === 'undefined' ? null : new AudioContext();
    if (this.ctx) {
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.spectrum = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private load(ctx: AudioContext, track: Track): Promise<AudioBuffer[]> {
    const cached = this.buffers.get(track);
    if (cached) return cached;
    const p = Promise.all(
      ['base', 'intense'].map(async (layer) => {
        const res = await fetch(`${this.folder}/${track}-${layer}.ogg`);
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
    out.gain.linearRampToValueAtTime(this.options.volume ?? VOLUME, now + 0.4);
    out.connect(this.analyser ?? ctx.destination);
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
