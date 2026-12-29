import { ChangeDetectionStrategy, Component, ElementRef, NgZone, type OnDestroy, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { BenchReport } from '../../domain/bench.types';
import { BENCH_REPORTS, NEW_DEPTH_ESTIMATOR, provideRelieve } from '../composition-root';
import { Cinema } from '../player/cinema';
import type { CinemaOptions } from '../player/cinema.types';
import { openVideo } from '../player/open-video';
import { reportText } from '../player/report-text';
import { AHEAD_RATES, AHEAD_TIMES, BATCHES, DEFAULT_OPTIONS, DEPTH_SIDES, DURATIONS, FILM_LAYERS, MAP_RATES, VARIANTS } from './relieve-page.constants';

/** Relieve page: picks a video, opens the cinema with it and shows how the headset coped. */
@Component({
  selector: 'vrmg-relieve-page',
  imports: [RouterLink],
  templateUrl: './relieve-page.component.html',
  styleUrl: './relieve-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideRelieve()],
})
export class RelievePageComponent implements OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly reports = inject(BENCH_REPORTS);
  private readonly newDepthEstimator = inject(NEW_DEPTH_ESTIMATOR);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  protected readonly filmLayers = FILM_LAYERS;
  protected readonly variants = VARIANTS;
  protected readonly depthSides = DEPTH_SIDES;
  protected readonly aheadTimes = AHEAD_TIMES;
  protected readonly aheadRates = AHEAD_RATES;
  protected readonly batches = BATCHES;
  protected readonly mapRates = MAP_RATES;
  protected readonly durations = DURATIONS;
  protected readonly options = signal<CinemaOptions>(DEFAULT_OPTIONS);
  protected readonly source = signal('');
  protected readonly step = signal<'setup' | 'loading' | 'ready'>('setup');
  protected readonly message = signal('');
  protected readonly status = signal<string[]>([]);
  protected readonly report = signal<BenchReport | null>(this.reports.last());
  protected readonly hasHeadset = signal(false);
  protected readonly copied = signal(false);
  private cinema: Cinema | null = null;
  private isGone = false;

  constructor() {
    void navigator.xr?.isSessionSupported('immersive-vr').then((supported) => this.hasHeadset.set(supported));
  }

  ngOnDestroy(): void {
    this.isGone = true;
    this.close();
    this.forgetFile();
  }

  protected set(change: Partial<CinemaOptions>): void {
    this.options.update((options) => ({ ...options, ...change }));
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected onFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.forgetFile();
    this.source.set(file ? URL.createObjectURL(file) : '');
    // Without waiting for a button, so the 3D is well under way by the time the viewer goes in.
    if (file) void this.prepare();
  }

  protected async prepare(): Promise<void> {
    this.close();
    this.step.set('loading');
    this.message.set('Opening the video…');
    try {
      const video = await openVideo(this.source());
      if (this.isGone) return;
      // A canvas keeps its graphics context for good, so every playback gets a new one.
      const canvas = document.createElement('canvas');
      this.stage().nativeElement.replaceChildren(canvas);
      const options = this.options();
      // The cinema draws on every frame, and Angular has nothing to check in most of them.
      const cinema = this.zone.runOutsideAngular(
        () =>
          new Cinema(
            canvas,
            video,
            options,
            {
              onLoading: (text) => this.message.set(text),
              onError: (text) => this.message.set(text),
              onStatus: (lines) => this.status.set(lines),
              onReport: (report) => this.keep(report),
            },
            this.newDepthEstimator
          )
      );
      this.cinema = cinema;
      await this.zone.runOutsideAngular(() => cinema.prepare());
      if (this.cinema !== cinema) return;
      this.step.set('ready');
      this.message.set('You can go in now.');
    } catch (error) {
      if (this.isGone) return;
      this.close();
      this.explain(error);
    }
  }

  protected enterVr(): void {
    this.run((cinema) => cinema.enterVr());
  }

  /** Tries several settings one after another, to find the one this headset can keep up with. */
  protected compare(): void {
    this.run((cinema) => cinema.enterVr(true));
  }

  protected playHere(): void {
    this.run((cinema) => cinema.play());
  }

  protected toggleRelief(): void {
    this.cinema?.toggleRelief();
  }

  protected stop(): void {
    this.cinema?.finish();
    this.close();
    this.message.set('');
  }

  protected async copy(report: BenchReport): Promise<void> {
    try {
      await navigator.clipboard.writeText(reportText(report));
      this.copied.set(true);
    } catch (error) {
      this.explain(error);
    }
  }

  private run(action: (cinema: Cinema) => Promise<void>): void {
    const { cinema } = this;
    if (cinema) this.zone.runOutsideAngular(() => action(cinema)).catch((error: unknown) => this.explain(error));
  }

  private keep(report: BenchReport): void {
    this.reports.save(report);
    this.copied.set(false);
    this.report.set(report);
  }

  private explain(error: unknown): void {
    this.message.set(error instanceof Error ? error.message : String(error));
  }

  private close(): void {
    this.cinema?.dispose();
    this.cinema = null;
    this.status.set([]);
    this.step.set('setup');
  }

  private forgetFile(): void {
    if (this.source()) URL.revokeObjectURL(this.source());
  }
}
