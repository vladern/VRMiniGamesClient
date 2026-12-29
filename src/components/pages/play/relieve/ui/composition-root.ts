import { isDevMode, type Provider } from '@angular/core';
import { BenchReportsSender } from '../infrastructure/bench-reports.sender';
import { BenchReportsStorage } from '../infrastructure/bench-reports.storage';
import { DepthWorkerClient } from '../infrastructure/depth/depth-worker.client';
import { JellyfinServer } from '../infrastructure/jellyfin/jellyfin-server';
import { PreferencesStorage } from '../infrastructure/preferences.storage';
import { WatchedFilmsStorage } from '../infrastructure/watched-films.storage';
import { isLightDevice } from './session/is-light-device';
import { LibrarySession } from './session/library-session';
import { RelieveSession } from './session/relieve-session';
import { BENCH_REPORTS, MEDIA_SERVER, NEW_DEPTH_ESTIMATOR, PREFERENCES, WATCHED_FILMS } from './tokens';

/** What the Relieve page needs from outside its section. */
export function provideRelieve(): Provider[] {
  return [
    { provide: NEW_DEPTH_ESTIMATOR, useValue: () => new DepthWorkerClient() },
    { provide: BENCH_REPORTS, useFactory: () => (isDevMode() ? new BenchReportsSender(new BenchReportsStorage()) : new BenchReportsStorage()) },
    { provide: MEDIA_SERVER, useFactory: () => new JellyfinServer(isLightDevice()) },
    { provide: PREFERENCES, useFactory: () => new PreferencesStorage() },
    { provide: WATCHED_FILMS, useFactory: () => new WatchedFilmsStorage() },
    RelieveSession,
    LibrarySession,
  ];
}
