import type { SoundPlayer } from '../../domain/ports/sound-player.port';
import type { Cell, Reactivity } from '../../domain/reactivity';

export function clampStereoPan(pan: number): number {
  if (!Number.isFinite(pan)) return 0;
  return Math.max(-1, Math.min(1, pan));
}

const SYNTHWAVE_BARS: { arp: number[]; bass: number }[] = [
  { arp: [220.0, 261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 261.63], bass: 55.0 },
  { arp: [174.61, 220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 220.0], bass: 43.65 },
  { arp: [146.83, 174.61, 220.0, 261.63, 329.63, 261.63, 220.0, 174.61], bass: 73.42 },
  { arp: [196.0, 246.94, 293.66, 392.0, 164.81, 207.65, 246.94, 329.63], bass: 49.0 },
];

const SFX_STORAGE_KEY = 'vrmg_sfx_enabled';
const MUSIC_STORAGE_KEY = 'vrmg_music_enabled';

export class WebAudioSoundPlayer implements SoundPlayer {
  private ctx: AudioContext | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private stepIndex = 0;

  readonly sfxEnabled: Cell<boolean>;
  readonly musicEnabled: Cell<boolean>;
  readonly sceneActive: Cell<boolean>;
  readonly musicPlaying: Cell<boolean>;

  constructor({ cell }: Reactivity) {
    this.sfxEnabled = cell(this.readPref(SFX_STORAGE_KEY, true));
    this.musicEnabled = cell(this.readPref(MUSIC_STORAGE_KEY, true));
    this.sceneActive = cell(false);
    this.musicPlaying = cell(false);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const unlock = () => {
        this.unlockAudio();
        if (this.ctx?.state === 'running') {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        }
      };
      // Never pass { passive: true } on window 'keydown' because Zone.js shares one global listener
      // and would make @HostListener('window:keydown') passive, breaking event.preventDefault()!
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock);

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          this.syncMusicLoop();
        });
      }
    }
  }

  unlockAudio(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.syncMusicLoop();
  }

  toggleSfx(): void {
    const next = !this.sfxEnabled();
    this.sfxEnabled.set(next);
    this.writePref(SFX_STORAGE_KEY, next);
    if (next) {
      this.unlockAudio();
      this.playMove(0);
    }
  }

  toggleMusic(): void {
    const next = !this.musicEnabled();
    this.musicEnabled.set(next);
    this.writePref(MUSIC_STORAGE_KEY, next);
    if (next) {
      this.unlockAudio();
    }
    this.syncMusicLoop();
  }

  setSceneActive(active: boolean): void {
    this.sceneActive.set(active);
    this.syncMusicLoop();
  }

  /** Short rising double chirp, panned towards an incoming threat; urgency 0..1 raises pitch and volume. */
  playThreatWarning(pan = 0, urgency = 0.5): void {
    const u = Math.max(0, Math.min(1, urgency));
    const base = 880 + 520 * u;
    for (let i = 0; i < 2; i++) {
      this.tone({
        startFreq: base,
        endFreq: base * 1.35,
        duration: 0.05,
        delay: i * 0.075,
        type: 'square',
        gain: 0.035 + 0.04 * u,
        pan,
        filterCutoff: 3200,
      });
    }
  }

  playMove(pan = 0): void {
    this.tone({
      startFreq: 520,
      endFreq: 680,
      duration: 0.038,
      type: 'triangle',
      gain: 0.075,
      pan,
    });
  }

  playRotate(pan = 0): void {
    this.tone({
      startFreq: 420,
      endFreq: 860,
      duration: 0.068,
      type: 'sine',
      gain: 0.095,
      pan,
    });
  }

  playSoftDrop(pan = 0): void {
    this.tone({
      startFreq: 250,
      endFreq: 185,
      duration: 0.032,
      type: 'triangle',
      gain: 0.06,
      pan,
    });
  }

  playHardDrop(pan = 0): void {
    this.tone({
      startFreq: 260,
      endFreq: 54,
      duration: 0.145,
      type: 'sawtooth',
      gain: 0.13,
      pan,
      filterCutoff: 950,
    });
  }

  playLineClear(linesCount: number): void {
    const notes =
      linesCount >= 4
        ? [523.25, 659.25, 783.99, 1046.5]
        : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.tone({
        startFreq: freq,
        endFreq: freq * 1.015,
        duration: 0.14,
        delay: idx * 0.055,
        type: 'triangle',
        gain: 0.11,
        pan: (idx - (notes.length - 1) / 2) * 0.35,
      });
    });
  }

  playPaddleHit(rally: number, pan = 0, isPlayer = true): void {
    const multiplier = Math.min(1.85, 1 + Math.max(0, rally) * 0.035);
    const base = (isPlayer ? 330 : 262) * multiplier;
    this.tone({
      startFreq: base,
      endFreq: base * 1.42,
      duration: 0.085,
      type: 'triangle',
      gain: 0.13,
      pan,
    });
  }

  playWallBounce(pan = 0): void {
    this.tone({
      startFreq: 215,
      endFreq: 150,
      duration: 0.06,
      type: 'sine',
      gain: 0.09,
      pan,
    });
  }

  playScore(playerScored: boolean): void {
    const seq = playerScored ? [440, 554.37, 659.25] : [329.63, 261.63, 196.0];
    seq.forEach((freq, idx) => {
      this.tone({
        startFreq: freq,
        endFreq: freq,
        duration: 0.13,
        delay: idx * 0.075,
        type: playerScored ? 'triangle' : 'sawtooth',
        gain: 0.105,
        pan: (idx - 1) * 0.25,
        filterCutoff: playerScored ? 2400 : 900,
      });
    });
  }

  /**
   * Synthesized stadium cheer: a swell of band-passed noise (crowd roar), a few
   * rising "woo" voices and scattered claps. intensity 0..1 scales loudness and length.
   */
  playCrowdCheer(intensity = 1): void {
    if (!this.sfxEnabled()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const k = Math.max(0.2, Math.min(1, intensity));
    try {
      const start = ctx.currentTime + 0.02;
      const duration = 1.4 + 1.1 * k;
      const noise = this.noiseBuffer(ctx);

      // Crowd roar: two band-passed noise layers swelling in and fading out
      const roarBands: [number, number, number][] = [
        [520, 0.9, 0.16],
        [1500, 1.4, 0.09],
      ];
      for (const [freq, q, level] of roarBands) {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        src.loop = true;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.setValueAtTime(freq * 0.85, start);
        band.frequency.linearRampToValueAtTime(freq * 1.15, start + duration * 0.35);
        band.frequency.linearRampToValueAtTime(freq, start + duration);
        band.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(level * k, start + 0.25);
        g.gain.setValueAtTime(level * k, start + duration * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        src.connect(band);
        band.connect(g);
        g.connect(ctx.destination);
        src.start(start, Math.random() * 1.5);
        src.stop(start + duration + 0.05);
      }

      // "Woo" voices: soft sawtooth glides through a vowel-like filter, spread across the stereo field
      const voices = Math.round(4 + 5 * k);
      for (let i = 0; i < voices; i++) {
        const delay = Math.random() * 0.35;
        const len = 0.6 + Math.random() * 0.7 * k;
        const base = 260 + Math.random() * 320;
        this.scheduleNote(ctx, {
          startFreq: base,
          endFreq: base * (1.3 + Math.random() * 0.35),
          duration: len,
          delay: delay + 0.02,
          type: 'sawtooth',
          gain: 0.012 + 0.012 * k,
          pan: Math.random() * 1.6 - 0.8,
          filterCutoff: 1100 + Math.random() * 700,
        });
      }

      // Claps: short high-passed noise bursts at random times
      const claps = Math.round(10 + 22 * k);
      for (let i = 0; i < claps; i++) {
        const t = start + 0.1 + Math.random() * duration * 0.75;
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1800 + Math.random() * 1400;
        hp.Q.value = 1.2;
        const g = ctx.createGain();
        const level = (0.05 + Math.random() * 0.05) * k;
        g.gain.setValueAtTime(level, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        let last: AudioNode = g;
        src.connect(hp);
        hp.connect(g);
        if (typeof ctx.createStereoPanner === 'function') {
          const panner = ctx.createStereoPanner();
          panner.pan.value = Math.random() * 1.8 - 0.9;
          g.connect(panner);
          last = panner;
        }
        last.connect(ctx.destination);
        src.start(t, Math.random() * 1.5);
        src.stop(t + 0.06);
      }
    } catch {
      // Ignore Web Audio scheduling errors on restricted browsers
    }
  }

  playGameOver(): void {
    const seq = [440, 369.99, 311.13, 220];
    seq.forEach((freq, idx) => {
      this.tone({
        startFreq: freq,
        endFreq: freq * 0.94,
        duration: 0.17,
        delay: idx * 0.095,
        type: 'sawtooth',
        gain: 0.1,
        pan: 0,
        filterCutoff: 850,
      });
    });
  }

  playSocialPing(isEmote = false): void {
    const seq = isEmote ? [659.25, 880.0] : [587.33, 783.99];
    seq.forEach((freq, idx) => {
      this.tone({
        startFreq: freq,
        endFreq: freq,
        duration: 0.085,
        delay: idx * 0.055,
        type: 'sine',
        gain: 0.065,
        pan: 0,
        filterCutoff: 2400,
      });
    });
  }

  private syncMusicLoop(): void {
    const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const shouldPlay =
      !isHidden && this.musicEnabled() && this.sceneActive() && this.ensureContext() !== null;
    if (!shouldPlay) {
      if (this.musicTimer !== null) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.musicPlaying.set(false);
      return;
    }

    if (this.musicTimer !== null) {
      this.musicPlaying.set(true);
      return;
    }

    this.musicPlaying.set(true);
    this.musicTimer = setInterval(() => this.playSynthwaveStep(), 185);
  }

  private playSynthwaveStep(): void {
    if (!this.musicEnabled() || !this.sceneActive()) {
      this.syncMusicLoop();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const totalStep = this.stepIndex++;
    const bar = SYNTHWAVE_BARS[Math.floor(totalStep / 8) % SYNTHWAVE_BARS.length];
    const subStep = totalStep % 8;
    const arpFreq = bar.arp[subStep];
    const pan = subStep % 2 === 0 ? -0.28 : 0.28;

    this.scheduleNote(ctx, {
      startFreq: arpFreq,
      endFreq: arpFreq,
      duration: 0.155,
      delay: 0,
      type: 'triangle',
      gain: 0.038,
      pan,
      filterCutoff: 1350,
    });

    if (subStep === 0 || subStep === 4) {
      this.scheduleNote(ctx, {
        startFreq: bar.bass,
        endFreq: bar.bass,
        duration: 0.34,
        delay: 0,
        type: 'sawtooth',
        gain: 0.048,
        pan: 0,
        filterCutoff: 340,
      });
    }
  }

  private tone(opts: {
    startFreq: number;
    endFreq: number;
    duration: number;
    delay?: number;
    type: OscillatorType;
    gain: number;
    pan: number;
    filterCutoff?: number;
  }): void {
    if (!this.sfxEnabled()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.scheduleNote(ctx, opts);
  }

  private scheduleNote(
    ctx: AudioContext,
    opts: {
      startFreq: number;
      endFreq: number;
      duration: number;
      delay?: number;
      type: OscillatorType;
      gain: number;
      pan: number;
      filterCutoff?: number;
    }
  ): void {
    try {
      const start = ctx.currentTime + (opts.delay ?? 0);
      const end = start + opts.duration;

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = opts.type;
      osc.frequency.setValueAtTime(opts.startFreq, start);
      if (opts.endFreq !== opts.startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), end);
      }

      gainNode.gain.setValueAtTime(0.0001, start);
      gainNode.gain.linearRampToValueAtTime(opts.gain, start + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

      let lastNode: AudioNode = osc;

      if (opts.filterCutoff && typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(opts.filterCutoff, start);
        lastNode.connect(filter);
        lastNode = filter;
      }

      lastNode.connect(gainNode);
      lastNode = gainNode;

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(clampStereoPan(opts.pan), start);
        lastNode.connect(panner);
        lastNode = panner;
      }

      lastNode.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.01);
    } catch {
      // Ignore Web Audio scheduling errors on restricted browsers
    }
  }

  private noise: AudioBuffer | null = null;

  /** Two seconds of white noise, created once and reused. */
  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise && this.noise.sampleRate === ctx.sampleRate) return this.noise;
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buffer;
    return buffer;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof globalThis === 'undefined') return null;
    const AudioCtx =
      (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
        .AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private readPref(key: string, fallback: boolean): boolean {
    try {
      if (typeof window === 'undefined' || !('localStorage' in window)) return fallback;
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : raw === '1';
    } catch {
      return fallback;
    }
  }

  private writePref(key: string, value: boolean): void {
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) {
        window.localStorage.setItem(key, value ? '1' : '0');
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}
