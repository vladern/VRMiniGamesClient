import type { BenchReport, BenchWindow } from '../../../domain/bench.types';
import { TARGETS } from '../../../domain/targets';
import type { FilmReel } from '../film/film-reel';
import type { ReelFigures } from '../film/film-reel.types';
import { BenchRecorder } from './bench-recorder';
import { buildReport } from './build-report';

const WINDOW_MS = 10_000;
/** The first seconds fill caches and settle the audio delay, so they aren't measured. */
const WARM_UP_MS = 5_000;

/** Watches how the film goes, ten seconds at a time. */
export class SessionMeter {
  readonly recorder = new BenchRecorder();
  readonly windows: BenchWindow[] = [];
  /** One line per test, when several settings are compared. */
  readonly tuning: string[] = [];
  /** Seconds since the measuring started. */
  second = 0;
  private startedAt = 0;
  private windowAt = 0;
  private battery: { level: number } | null = null;
  private resolveNext: ((window: BenchWindow | null) => void) | null = null;

  async watchBattery(): Promise<void> {
    const { getBattery } = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
    this.battery = (await getBattery?.call(navigator).catch(() => null)) ?? null;
  }

  restart(): void {
    this.startedAt = 0;
    this.windows.length = 0;
    this.second = 0;
  }

  /** The next ten seconds, or null if the session ends before. */
  next(): Promise<BenchWindow | null> {
    return new Promise((resolve) => (this.resolveNext = resolve));
  }

  stop(): void {
    this.resolveNext?.(null);
    this.resolveNext = null;
  }

  /** The measures of the last ten seconds, when they are complete. */
  tick(now: number, time: number, refreshHz: number, reel: Pick<FilmReel, 'phase' | 'figures'>): BenchWindow | null {
    this.recorder.frame(time, 1000 / refreshHz);
    if (reel.phase !== 'playing') return null;
    if (this.startedAt === 0) this.startedAt = now + WARM_UP_MS;
    if (now < this.startedAt) {
      this.recorder.open(now, reel.figures);
      this.windowAt = now;
      return null;
    }
    if (now - this.windowAt < WINDOW_MS) return null;
    this.windowAt = now;
    this.second = (now - this.startedAt) / 1000;
    const { figures } = reel;
    const window = this.recorder.close(now, this.second, figures, this.battery ? Math.round(this.battery.level * 100) : null);
    if (figures.margin !== null) window.aheadSeconds = Number.isFinite(figures.margin) ? figures.margin : null;
    this.windows.push(window);
    this.resolveNext?.(window);
    this.resolveNext = null;
    return window;
  }

  report(settings: BenchReport['settings'], place: BenchReport['device'], { ai, frameSource, delay, delayChanges, waits, cuts, flatAt, failures }: ReelFigures, hasEnded: boolean): BenchReport {
    const device = {
      browser: navigator.userAgent,
      gpu: ai?.gpu ?? null,
      modelFrom: ai?.origin ?? null,
      modelLoadMs: ai ? Math.round(ai.loadMs) : null,
      frameSource,
      pictureDelayMs: Math.round(delay * 1000),
      delayChanges,
      waits,
      shotCuts: cuts,
      flatAt: flatAt.join(' '),
      aiFailures: failures.join(' | '),
      ...place,
    };
    return buildReport({ settings, device, tuning: this.tuning, windows: this.windows }, this.startedAt, TARGETS.sessionMinutes, hasEnded);
  }
}
